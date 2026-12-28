import { expect, test, type Page } from "@playwright/test";

import { answerNewEvent, createEvent } from "./new-event";

/*
 * The event editor on a phone: the content first, then the «Publicación» panel, and the save bar always in reach
 * above the tab bar, with nothing wider than the screen. A new event asks one question at a time.
 * On the edit page the page owns the columns (08): Fotos follows the content, then «Publicación», then Inscripción.
 */
const PASSWORD = process.env.ADMIN_PASSWORD ?? "";

test.use({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "x-real-ip": `198.51.100.${(Date.now() % 250) + 1}` } });

async function logInAsAdmin(page: Page) {
  expect(PASSWORD, "run the suite with `npm run e2e`").not.toBe("");
  await page.goto("/login");
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

const saveBar = (page: Page) => page.locator('[data-slot="action-bar"]');
const tabBar = (page: Page) => page.getByRole("navigation", { name: "Áreas" });

/** The save bar is on screen, whole, and sits on top of the tab bar without covering it. */
async function expectSaveBarInReach(page: Page, submitLabel: RegExp) {
  await expect(saveBar(page).getByRole("button", { name: submitLabel })).toBeInViewport({ ratio: 1 });

  const bar = (await saveBar(page).boundingBox())!;
  const tabs = (await tabBar(page).boundingBox())!;

  expect(bar.y).toBeGreaterThanOrEqual(0);
  expect(bar.y + bar.height).toBeLessThanOrEqual(tabs.y + 0.5);
}

async function expectFitsAPhone(page: Page, { submitLabel, segmented }: { submitLabel: RegExp; segmented: string[] }) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  // Publicado/Destacado first, under the title and in the first screen; then the content; then «Publicación» (preview
  // and schedule). All read in one go, so a scroll between them cannot skew it.
  const order = await page.evaluate(() => {
    const content = document.querySelector("form > .ad-stack")!.getBoundingClientRect();
    const state = document.querySelector('[data-slot="publish-state"]')!.getBoundingClientRect();
    const panel = document.querySelector('[data-slot="publish-side"] section')!.getBoundingClientRect();

    return { stateFirst: state.bottom <= content.top, stateInView: state.bottom + window.scrollY <= window.innerHeight, panelLast: panel.top >= content.bottom };
  });
  expect(order).toEqual({ stateFirst: true, stateInView: true, panelLast: true });
  await expect(page.locator('[data-slot="publish-state"]').getByRole("switch", { name: /Publicado/ })).toBeVisible();
  await expect(page.locator('[data-slot="publish-state"]').getByRole("switch", { name: /Destacado/ })).toBeVisible();

  // Every segmented control keeps its cells inside the content panel, and each label inside its cell, at least 44 px tall.
  for (const legend of segmented) {
    const cells = page.getByRole("group", { name: legend, exact: true }).locator("> div");

    expect(
      await cells.evaluate((element) => {
        const outer = element.closest(".ad-sheet")!.getBoundingClientRect();
        const labels = [...element.querySelectorAll<HTMLElement>("label")];

        return (
          element.getBoundingClientRect().right <= outer.right + 0.5 &&
          element.scrollWidth <= element.clientWidth &&
          labels.every((label) => label.scrollWidth <= label.clientWidth && label.getBoundingClientRect().height >= 44)
        );
      }),
    ).toBe(true);
  }

  // 44 px targets: the fields, the disclosures, the switches and the save button.
  const targets = [
    page.getByLabel("Título"),
    page.getByLabel(/^(Fecha|Mes)$/),
    page.getByLabel("Hora"),
    page.getByLabel("Lugar"),
    page.getByText("Más opciones", { exact: true }),
    page.getByText("Programar publicación y retiro", { exact: true }),
    page.locator("label").filter({ has: page.getByRole("switch", { name: "Publicado" }) }),
    page.locator("label").filter({ has: page.getByRole("switch", { name: "Destacado" }) }),
    saveBar(page).getByRole("button", { name: submitLabel }),
  ];
  for (const target of targets) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  // The preview card keeps every line, the registration chip included, inside the panel.
  const preview = page.getByRole("group", { name: "Así se verá en la página" });
  expect(await preview.evaluate((card) => [...card.children].every((line) => line.getBoundingClientRect().right <= card.getBoundingClientRect().right + 0.5))).toBe(true);

  // The save bar is in reach at the top of the page and halfway down it.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectSaveBarInReach(page, submitLabel);
  await page.evaluate(() => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) / 2));
  await expectSaveBarInReach(page, submitLabel);
}

for (const [name, path, registration] of [
  ["a new event", "/admin/events/new", { mode: "open", capacity: 120 }],
  ["a new event with registration", "/admin/registrations/new", { mode: "unl", capacity: 120, deadline: "2099-11-20T18:00" }],
] as const) {
  test(`${name} fits a phone on each of its questions, with the next step in reach above the tab bar`, async ({ page }) => {
    await logInAsAdmin(page);
    await page.goto(path, { waitUntil: "networkidle" });

    const fits = async (submitLabel: RegExp) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await expectSaveBarInReach(page, submitLabel);
    };

    await fits(/Continuar/);
    await answerNewEvent(page, { title: "Taller de redes", date: "2099-11-28", lugar: "Laboratorio de redes del bloque de Computación, segundo piso", registration }, null);
    await fits(/Publicar ahora/);
    await page.goBack();
    await expect(page.getByRole("heading", { name: "¿Hay que inscribirse?" })).toBeVisible();
    await fits(/Continuar/);
  });
}

test("an event's edit page fits a phone, with the save bar in reach above the tab bar", async ({ page }) => {
  await logInAsAdmin(page);
  await createEvent(page, { title: `E2E editor celular ${Date.now()}`, date: "2099-11-28" }, { publish: false });
  await page.goto(new URL(page.url()).pathname, { waitUntil: "networkidle" });

  await expectFitsAPhone(page, { submitLabel: /Guardar cambios/, segmented: ["Tipo", "¿Ya tienen el día?"] });

  // Content, Fotos, Inscripción, «Publicación»: read in one go. Fotos stays outside the event's form (no nested forms).
  const order = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const content = box("form > .ad-stack");
    const photos = box("#fotos");
    const panel = box('[data-slot="publish-side"] section');
    const registration = box("#inscripciones");

    return {
      photosAfterContent: photos.top >= content.bottom,
      registrationAfterPhotos: registration.top >= photos.bottom,
      panelAfterRegistration: panel.top >= registration.bottom,
      photosOutsideForm: document.querySelector("#fotos")!.closest("form") === null,
    };
  });
  expect(order).toEqual({ photosAfterContent: true, registrationAfterPhotos: true, panelAfterRegistration: true, photosOutsideForm: true });

  // The save bar stays in reach down to the end of the page, past the photos.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expectSaveBarInReach(page, /Guardar cambios/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
