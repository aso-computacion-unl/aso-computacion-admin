import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { createPrismaClient } from "@/infrastructure/prisma/create-client";
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

import { FORUM_SESSION_SECRET as SECRET, plantForumMemberSession, type PlantedForumMemberSession } from "./support/forum-session";
import { E2E_ORIGIN } from "./support/app-origin";

/*
 * The bottom bar a member has on a phone (docs/JOURNEYS.md, F4 to F9): Preguntas, Buscar, Preguntar (Responder in a thread that
 * takes replies) and Cuenta, at three phone sizes, and nothing of it on a wide screen.
 *
 * Opt-in like forum-member.spec.ts (a planted member session needs the signing secret):
 *
 *   FORUM_SESSION_SECRET=<at least 32 characters> npm run e2e
 *
 * Every row carries the `tb-` prefix; the spec removes its rows at the end.
 */
const BASE_URL = E2E_ORIGIN;
// Optional: a directory for screenshots to look at (never committed).
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR ?? "";
const prisma = createPrismaClient(process.env.DATABASE_URL);
const now = new Date();
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

const MEMBER_IDS = ["tb-member", "tb-author"];
// Two categories, so «Preguntar» has to ask, whatever other specs left behind.
const CATEGORIES = [
  { id: "tb-cat-1", slug: "tb-redes", name: "Redes TB" },
  { id: "tb-cat-2", slug: "tb-compiladores", name: "Compiladores TB" },
] as const;
const CATEGORY_IDS = CATEGORIES.map((category) => category.id);
const OPEN = "/foro/hilo/tb-open";
const LOCKED = "/foro/hilo/tb-locked";

const PHONES = [
  { width: 375, height: 812 },
  { width: 320, height: 568 },
  { width: 812, height: 375 },
  // A small phone upright with the browser's own bars: as short as one held sideways, without its width.
  { width: 320, height: 460 },
];

let member: PlantedForumMemberSession;

test.skip(!SECRET, "set FORUM_SESSION_SECRET to run the signed-in forum suite");

test.beforeAll(async () => {
  if (!SECRET) return;

  await cleanUp();
  member = await plantForumMemberSession(prisma, { memberId: "tb-member", displayName: "Daniela P." });
  await prisma.forumMember.create({ data: { id: "tb-author", email: "tb-author@unl.edu.ec", googleSub: "sub-tb-author", displayName: "Mateo R." } });
  for (const [index, category] of CATEGORIES.entries()) await prisma.forumCategory.create({ data: { ...category, description: `Categoría ${category.name}`, sortOrder: 95 + index, updatedAt: now } });

  const body = Array.from({ length: 12 }, (_, index) => `Párrafo ${index + 1} de un hilo largo, para que la página tenga por dónde bajar.`).join("\n\n");
  const thread = (id: string, title: string, over: Record<string, unknown> = {}) =>
    prisma.forumThread.create({ data: { id, categoryId: CATEGORIES[0].id, authorId: "tb-author", title, body, createdAt: ago(60), updatedAt: ago(60), lastActivityAt: ago(5), ...over } });

  await thread("tb-open", "Subredes TB sin calculadora");
  await thread("tb-locked", "Cableado TB cerrado", { lockedAt: ago(5) });
});

test.afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

async function cleanUp() {
  await prisma.forumThread.deleteMany({ where: { categoryId: { in: CATEGORY_IDS } } });
  await prisma.forumSession.deleteMany({ where: { memberId: { in: MEMBER_IDS } } });
  await prisma.forumMember.deleteMany({ where: { id: { in: MEMBER_IDS } } });
  await prisma.forumCategory.deleteMany({ where: { id: { in: CATEGORY_IDS } } });
}

async function memberPage(browser: Browser, viewport: { width: number; height: number }): Promise<Page> {
  const context = await browser.newContext({ viewport, baseURL: BASE_URL, hasTouch: true });
  await context.addCookies([member.cookie]);

  return context.newPage();
}

const bar = (page: Page) => page.getByRole("navigation", { name: "Foro", exact: true });
const searchTab = (page: Page) => bar(page).getByRole("button", { name: "Buscar" });
const newTab = (page: Page) => bar(page).getByRole("button", { name: "Preguntar o proponer" });
const accountTab = (page: Page) => bar(page).getByRole("button", { name: /^Menú de cuenta: Daniela P\./ });
const searchField = (page: Page) => page.getByRole("searchbox", { name: "Buscar en el foro" });

/** Opens what a tab opens; the tap may land before the page is interactive (hydration). */
async function openTab(tab: Locator) {
  await expect(async () => {
    if ((await tab.getAttribute("aria-expanded")) !== "true") await tab.click({ timeout: 1000 });
    await expect(tab).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
  }).toPass();
}

async function expectNoSidewaysScroll(page: Page, where: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), where).toBeLessThanOrEqual(0);
}

/** Thumb-sized, whole on the screen and with nothing on top. */
async function expectTappable(page: Page, control: Locator, where: string) {
  const { width, height } = page.viewportSize()!;

  // A trial click scrolls to it first, inside a panel too, and fails if anything covers it.
  await control.click({ trial: true });
  const box = (await control.boundingBox())!;

  expect(box.width, where).toBeGreaterThanOrEqual(44);
  expect(box.height, where).toBeGreaterThanOrEqual(44);
  expect(box.x, where).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, where).toBeLessThanOrEqual(width);
  expect(box.y, where).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height, where).toBeLessThanOrEqual(height);
}

async function screenshot(page: Page, name: string) {
  if (!SCREENSHOT_DIR) return;

  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const { width, height } = page.viewportSize()!;

  await page.screenshot({ path: join(SCREENSHOT_DIR, `${name}-${width}x${height}.png`) });
}

for (const viewport of PHONES) {
  const size = `${viewport.width}x${viewport.height}`;

  test(`at ${size} the bar and what it opens fit the screen, every target can be tapped and the header is only the brand`, async ({ browser }) => {
    const page = await memberPage(browser, viewport);

    for (const [path, name, tabs] of [
      ["/foro", "lista", ["Preguntas", "Buscar", "Preguntar", "Cuenta"]],
      [OPEN, "hilo", ["Preguntas", "Buscar", "Responder", "Cuenta"]],
      [`/foro/c/${CATEGORIES[0].slug}/nuevo`, "nuevo", ["Preguntas", "Buscar", "Preguntar", "Cuenta"]],
    ] as const) {
      await page.goto(path);
      await expect(bar(page)).toBeVisible();
      await expectNoSidewaysScroll(page, path);

      const items = bar(page).locator("ul > li:visible");
      await expect(items).toHaveCount(tabs.length);
      for (const [index, label] of tabs.entries()) {
        const tab = items.nth(index).locator(".forum-tab");

        await expect(tab.getByText(label, { exact: label !== "Preguntar" }).last()).toBeVisible();
        await expectTappable(page, tab, `${path} ${label}`);
        expect(await tab.evaluate((element) => element.scrollWidth - element.clientWidth), `${path}: «${label}» fits its tab`).toBeLessThanOrEqual(0);
      }

      const header = page.getByRole("banner");
      await expect(header.getByRole("link")).toHaveCount(1);
      await expect(header.getByRole("link", { name: "ASO Computación Foro, inicio" })).toBeVisible();
      await expect(header.getByRole("button")).toHaveCount(0);
      await screenshot(page, name);

      // The end of the page clears the bar.
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      const end = await page.evaluate(() => {
        const main = document.querySelector("#main")!.getBoundingClientRect();
        // Every page leaves 4rem at its end.
        return main.bottom - 64;
      });
      expect(end, `${path}: end of the page`).toBeLessThanOrEqual((await bar(page).boundingBox())!.y);
    }

    // Cuenta: the site and the sign-out, over the bar.
    await page.goto("/foro");
    await openTab(accountTab(page));
    for (const action of [bar(page).getByRole("link", { name: "Inicio" }), bar(page).getByRole("link", { name: "Inscripciones" }), bar(page).getByRole("button", { name: "Cerrar sesión" })]) {
      await expectTappable(page, action, `Cuenta ${size}`);
    }
    await expectNoSidewaysScroll(page, "Cuenta");
    await screenshot(page, "cuenta");
    await page.keyboard.press("Escape");
    await expect(accountTab(page)).toBeFocused();

    // Nuevo: the choice of category.
    await openTab(newTab(page));
    for (const { name, slug } of CATEGORIES) {
      const link = bar(page).getByRole("link", { name });

      await expect(link).toHaveAttribute("href", `/foro/c/${slug}/nuevo`);
      await expectTappable(page, link, `Nuevo ${size}`);
    }
    await expectNoSidewaysScroll(page, "Nuevo");
    await screenshot(page, "elegir-categoria");
    await page.keyboard.press("Escape");

    // Buscar: at the top, where the keyboard does not reach.
    await openTab(searchTab(page));
    await expect(searchField(page)).toBeFocused();
    await expectTappable(page, searchField(page), `Buscar ${size}`);
    expect((await searchField(page).boundingBox())!.y).toBeLessThan(viewport.height / 2);
    await expect(bar(page)).toBeHidden();
    await expectNoSidewaysScroll(page, "Buscar");
    await screenshot(page, "buscar");

    await page.context().close();
  });
}

test("a search started in a thread leads to its results, and from the list it stays in the category and the state", async ({ browser }) => {
  const page = await memberPage(browser, PHONES[0]!);

  await page.goto(OPEN);
  await openTab(searchTab(page));
  await searchField(page).fill("subredes tb");
  await searchField(page).press("Enter");
  await expect(page).toHaveURL("/foro?q=subredes+tb");
  await expect(page.getByRole("heading", { name: '1 resultado para "subredes tb"' })).toBeVisible();
  await expect(page.getByRole("link", { name: "Quitar búsqueda" })).toBeVisible();
  // The list has no search of its own here: the space is the list's.
  await expect(searchField(page)).toBeHidden();

  await page.goto(`/foro?categoria=${CATEGORIES[0].slug}&estado=resueltos`);
  await openTab(searchTab(page));
  await searchField(page).fill("tb");
  await searchField(page).press("Enter");
  await expect(page).toHaveURL(`/foro?categoria=${CATEGORIES[0].slug}&estado=resueltos&q=tb`);

  // Escape closes it, brings the bar back and leaves the focus on the button; a tap outside closes it too.
  await openTab(searchTab(page));
  await expect(searchField(page)).toHaveValue("tb");
  await expect(bar(page)).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(searchField(page)).toBeHidden();
  await expect(searchTab(page)).toBeFocused();
  // «/» opens it too: the list's own field is hidden here.
  await page.keyboard.press("/");
  await expect(searchField(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await openTab(searchTab(page));
  await page.mouse.click(5, 400);
  await expect(searchField(page)).toBeHidden();
  await expect(bar(page)).toBeVisible();

  await page.context().close();
});

test("the strip of categories shows the current one, wherever it sits in the strip", async ({ browser }) => {
  const page = await memberPage(browser, PHONES[1]!);
  const strip = page.getByRole("navigation", { name: "Categoría" });

  // The last category starts past the right edge.
  await page.goto(`/foro?categoria=${CATEGORIES[1].slug}`);
  await expect(strip.getByRole("link", { name: CATEGORIES[1].name })).toBeInViewport({ ratio: 0.9 });

  // Changing category without a page load moves the strip too, and never the page.
  await strip.getByRole("link", { name: "Todas" }).click();
  await expect(page).toHaveURL("/foro");
  await expect(strip.getByRole("link", { name: "Todas" })).toBeInViewport({ ratio: 0.9 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.context().close();
});

test("«Preguntar» becomes «Responder» in a thread that takes replies, stays in a locked one, and the bar leaves while writing", async ({ browser }) => {
  const page = await memberPage(browser, PHONES[0]!);
  const reply = bar(page).getByRole("link", { name: "Responder" });

  await page.goto(LOCKED);
  await expect(newTab(page)).toBeVisible();
  await expect(reply).toBeHidden();

  // Without a page load too: the bar stays mounted from one page to the next.
  await bar(page).getByRole("link", { name: "Preguntas" }).click();
  await expect(page).toHaveURL("/foro");
  await page.goto(`/foro?categoria=${CATEGORIES[0].slug}`);
  await page.getByRole("main").getByRole("link", { name: /Subredes TB/ }).click();
  await expect(page).toHaveURL(OPEN);
  await expect(reply).toBeVisible();
  await expect(newTab(page)).toBeHidden();
  await expect(page.locator(".reply-pill")).toBeHidden();

  await reply.click();
  await expect(page.getByLabel("Tu respuesta")).toBeFocused();
  await expect(page.getByLabel("Tu respuesta")).toBeInViewport();
  await expect(bar(page)).toBeHidden();
  await page.getByLabel("Tu respuesta").blur();
  await expect(bar(page)).toBeVisible();

  // Narrowed to a category, «Preguntar» goes straight to its form.
  await page.goto(`/foro?categoria=${CATEGORIES[1].slug}`);
  await bar(page).getByRole("link", { name: "Preguntar o proponer" }).click();
  await expect(page).toHaveURL(`/foro/c/${CATEGORIES[1].slug}/nuevo`);
  await expect(bar(page).getByRole("link", { name: "Preguntar o proponer" })).toHaveAttribute("aria-current", "page");
  await page.getByLabel("Título").focus();
  await expect(bar(page)).toBeHidden();

  await page.context().close();
});

test("the sign-out lives in «Cuenta»; a visitor has no bar", async ({ browser }) => {
  const page = await memberPage(browser, PHONES[0]!);

  await page.goto("/foro");
  await openTab(accountTab(page));
  await bar(page).getByRole("button", { name: "Cerrar sesión" }).click();

  await expect(page.getByRole("link", { name: "Entrar con Google" })).toBeVisible();
  await expect(page.locator(".forum-tab-bar")).toHaveCount(0);

  await page.context().close();
  member = await plantForumMemberSession(prisma, { memberId: "tb-member", displayName: "Daniela P." });
});

test("on a wide screen there is no bar: the header, the list's search and the reply pill are where they were", async ({ browser }) => {
  const page = await memberPage(browser, { width: 1440, height: 900 });
  const header = page.getByRole("banner");

  await page.goto("/foro");
  await expect(page.locator(".forum-tab-bar")).toBeHidden();
  await expect(header.getByRole("button", { name: /^Menú de cuenta: Daniela P\./ })).toBeVisible();
  await expect(header.getByRole("link", { name: "Inscripciones" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("searchbox", { name: "Buscar en el foro" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("button", { name: "Preguntar o proponer" }).first()).toBeVisible();
  await screenshot(page, "lista");

  await page.goto(OPEN);
  await expect(page.locator(".forum-tab-bar")).toBeHidden();
  await expect(page.locator(".reply-pill")).toBeVisible();
  await screenshot(page, "hilo");

  await page.context().close();
});
