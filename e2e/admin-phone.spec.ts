import { createPrismaClient } from "@/infrastructure/prisma/create-client";
import { expect, test, type Page } from "@playwright/test";

/*
 * S8: on a phone (390, and 320, the narrowest supported) no admin screen scrolls sideways. One pass over every screen the relayout touched, the edit
 * pages included (an event with registration and a news item, seeded and removed here); Ajustes opens «Editar».
 */
const PASSWORD = process.env.ADMIN_PASSWORD ?? "";
const STAMP = Date.now().toString(36);
const EVENT_ID = `phone-${STAMP}-event`;
const NEWS_ID = `phone-${STAMP}-news`;
const prisma = createPrismaClient(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL);

const SCREENS = [
  "/admin",
  "/admin/events",
  "/admin/events/new",
  `/admin/events/${EVENT_ID}/edit`,
  "/admin/registrations",
  "/admin/registrations/new",
  `/admin/registrations/${EVENT_ID}/edit`,
  "/admin/news",
  "/admin/news/new",
  `/admin/news/${NEWS_ID}/edit`,
  "/admin/faqs/new",
  "/admin/commands/new",
  "/admin/socials/new",
  "/admin/sponsors/new",
  "/admin/board/new",
  "/admin/pillars/new",
  "/admin/settings",
  "/admin/usuarios",
  "/admin/sesiones",
  "/admin/registro",
  "/admin/papelera",
  "/admin/papelera/imagenes",
  "/admin/foro/reportes",
  "/admin/foro/reportes?estado=cerrados",
  "/admin/foro/miembros",
  "/admin/foro/categorias",
  "/admin/foro/categorias/new",
];

test.use({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "x-real-ip": `198.51.100.${(Date.now() % 250) + 1}` } });

test.beforeAll(async () => {
  // Long title and place: the edit pages must hold them without widening the page.
  const long = "Taller de Kubernetes y contenedores para principiantes del ciclo";
  await prisma.event.create({
    data: { id: EVENT_ID, slug: EVENT_ID, title: long, date: new Date("2099-11-28"), hora: "09:00 - 11:00", lugar: "Laboratorio de redes del bloque de Computación, segundo piso", isPublished: true, registrationMode: "open", registrationCapacity: 40, registrationDeadline: new Date("2099-11-27T23:00:00.000Z"), updatedAt: new Date() },
  });
  await prisma.newsItem.create({ data: { id: NEWS_ID, slug: NEWS_ID, title: long, summary: "Resumen", body: "Cuerpo", publishedAt: new Date("2099-11-20"), updatedAt: new Date() } });
});

test.afterAll(async () => {
  await prisma.event.deleteMany({ where: { id: EVENT_ID } });
  await prisma.newsItem.deleteMany({ where: { id: NEWS_ID } });
  await prisma.$disconnect();
});

async function logInAsAdmin(page: Page) {
  expect(PASSWORD, "run the suite with `npm run e2e`").not.toBe("");
  await page.goto("/login");
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test("the strip of a section starts at the current page, even when it is the last one", async ({ page }) => {
  await logInAsAdmin(page);

  for (const [path, label] of [["/admin/papelera", "Papelera"], ["/admin/settings", "Textos"]] as const) {
    await page.goto(path);
    await expect(page.locator('[data-slot="area-tabs"]').getByRole("link", { name: label })).toBeInViewport({ ratio: 1 });
  }
});

test("a field reached with the keyboard is not hidden behind the save bar and the tab bar on a phone", async ({ page }) => {
  await logInAsAdmin(page);
  await page.goto("/admin/foro/categorias/new", { waitUntil: "networkidle" });
  await page.getByLabel("Descripción (opcional)").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");

  const field = page.getByLabel("Dirección (opcional)");
  await expect(field).toBeFocused();
  const bar = page.locator('[data-slot="action-bar"]');
  // The page scrolls smoothly, so the gap is read until the scroll settles.
  await expect
    .poll(async () => {
      const [fieldBox, barBox] = await Promise.all([field.boundingBox(), bar.boundingBox()]);
      return fieldBox && barBox ? barBox.y - (fieldBox.y + fieldBox.height) : Number.NEGATIVE_INFINITY;
    })
    .toBeGreaterThanOrEqual(0);
});

test("no admin screen scrolls sideways on a phone", async ({ page }) => {
  test.setTimeout(120_000);
  await logInAsAdmin(page);

  for (const path of SCREENS) {
    await page.goto(path, { waitUntil: "networkidle" });
    if (path === "/admin/settings") await page.getByRole("button", { name: "Editar" }).click();

    for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(size);
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect.soft(width.scroll, `${path} scrolls sideways at ${size.width}px`).toBeLessThanOrEqual(width.client);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }
});
