import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Page, type TestInfo } from "@playwright/test";

const PASSWORD = process.env.ADMIN_PASSWORD ?? "";
// Signed cookie value of an editor session that scripts/run-e2e.mjs planted in the database (a named account).
const EDITOR_SESSION = process.env.E2E_EDITOR_SESSION ?? "";
const BASE_URL = "http://127.0.0.1:3100";
// Optional: a directory for evidence screenshots (never committed). Without it they only go to the test report.
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR ?? "";

// The phone sizes the admin is used at: a common large phone, the narrowest common one and the smallest supported.
const PHONES = [
  { width: 390, height: 844 },
  { width: 360, height: 740 },
  { width: 320, height: 568 },
];

test.beforeAll(() => {
  expect(PASSWORD, "run the suite with `npm run e2e`").not.toBe("");
  expect(EDITOR_SESSION, "run the suite with `npm run e2e`").not.toBe("");
});

async function logInAsAdmin(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

async function screenshot(page: Page, testInfo: TestInfo, name: string) {
  const body = await page.screenshot();

  await testInfo.attach(name, { body, contentType: "image/png" });
  if (SCREENSHOT_DIR) {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
    await page.screenshot({ path: join(SCREENSHOT_DIR, `${name}.png`) });
  }
}

/**
 * The account on a phone: one avatar button in the top bar (the rail's card is hidden, and the page starts with its own
 * content), marked in red in the emergency session. Its menu names the session and holds its actions, thumb-sized, on
 * the screen above the floating bottom bar, with nothing on top of them, and does not push the page sideways. The
 * emergency session has no account, so its menu has no «Mis sesiones» and explains the access instead.
 */
async function checkAccountMenu(page: Page, testInfo: TestInfo, label: "emergency" | "editor", viewport: { width: number; height: number }) {
  await expect(page.getByRole("region", { name: /^Sesión:/ })).toHaveCount(0);

  const bar = page.getByRole("banner").filter({ has: page.getByRole("link", { name: "ASO Computación, inicio de la administración" }) });
  const trigger = bar.getByRole("button", { name: /^Menú de cuenta/ });
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAccessibleName(label === "emergency" ? "Menú de cuenta: Emergencia" : /^Menú de cuenta: .+ Editor$/);
  await expect(bar.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(0);

  // The tap may land before the page is interactive (hydration).
  await expect(async () => {
    if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
  }).toPass();

  if (label === "emergency") await expect(bar.getByText(/acceso de emergencia con contraseña/i)).toBeVisible();

  const tabBar = page.locator("nav.fixed[aria-label='Áreas']");
  await expect(tabBar).toBeVisible();
  const tabBarTop = (await tabBar.boundingBox())!.y;

  const sessions = bar.getByRole("link", { name: "Mis sesiones" });
  await expect(sessions).toHaveCount(label === "emergency" ? 0 : 1);
  const items = [
    ...(label === "emergency" ? [] : [sessions]),
    bar.getByRole("button", { name: /Modo (oscuro|claro)/ }),
    bar.getByRole("button", { name: "Cerrar sesión" }),
  ];
  for (const target of [trigger, ...items]) {
    await expect(target).toBeVisible();
    const box = await target.boundingBox();
    expect(box, "the control has a box").not.toBeNull();
    expect(box!.x, `${label}: left edge on screen`).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width, `${label}: right edge on screen`).toBeLessThanOrEqual(viewport.width);
    expect(box!.y, `${label}: top edge on screen`).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height, `${label}: above the tab bar`).toBeLessThanOrEqual(tabBarTop);
    // A thumb-sized target.
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }

  // The open menu does not make the page scroll sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await screenshot(page, testInfo, `account-menu-${label}-${viewport.width}x${viewport.height}`);

  // Each action can be tapped: a trial click fails if anything (the tab bar, the page) covers it.
  for (const item of items) await item.click({ trial: true });
}

for (const viewport of PHONES) {
  test.describe(`the account menu at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, isMobile: false, hasTouch: true });

    test("the emergency session's menu stays on screen, above the tab bar, and every action can be tapped", async ({ page }, testInfo) => {
      await logInAsAdmin(page);
      await checkAccountMenu(page, testInfo, "emergency", viewport);
    });

    test("a named editor's menu stays on screen, above the tab bar, and every action can be tapped", async ({ page, context }, testInfo) => {
      await context.clearCookies();
      await context.addCookies([{ name: "admin_session", value: EDITOR_SESSION, url: BASE_URL }]);
      await page.goto("/admin");
      await expect(page).toHaveURL(/\/admin$/);
      await checkAccountMenu(page, testInfo, "editor", viewport);
    });
  });
}
