import { createPrismaClient } from "@/infrastructure/prisma/create-client";
import { expect, test } from "@playwright/test";
import { E2E_ORIGIN } from "./support/app-origin";

/*
 * The report queue as an editor works through it: one card per reported post, one decision for all its reports, and the way
 * back from it. The rows are planted straight in the
 * database (a student cannot sign in with Google here) and dated in 2000, so their post is the first card of the open
 * queue whatever other specs left in it; the specs that run later still find the queue as they expect, because
 * this one removes its rows at the end.
 */
const prisma = createPrismaClient(process.env.DATABASE_URL);
const EDITOR_SESSION = process.env.E2E_EDITOR_SESSION ?? "";
const PASSWORD = process.env.ADMIN_PASSWORD ?? "";
const BASE_URL = E2E_ORIGIN;
const THREAD = { id: "fmod-thread", title: "Hilo de moderación E2E" };
const MEMBERS = ["fmod-author", "fmod-reporter-1", "fmod-reporter-2"] as const;
const REPORTS = ["fmod-report-1", "fmod-report-2"] as const;

test.beforeAll(async () => {
  expect(EDITOR_SESSION, "run the suite with `npm run e2e`").not.toBe("");
  await cleanUp();

  const now = new Date();

  await prisma.forumCategory.create({ data: { id: "fmod-cat", slug: "fmod-cat", name: "Moderación (e2e)", sortOrder: 98, updatedAt: now } });
  for (const id of MEMBERS) await prisma.forumMember.create({ data: { id, email: `${id}@unl.edu.ec`, googleSub: `sub-${id}`, displayName: id === "fmod-author" ? "Autora E2E" : `Quien reporta ${id.slice(-1)}` } });
  await prisma.forumThread.create({ data: { id: THREAD.id, categoryId: "fmod-cat", authorId: "fmod-author", title: THREAD.title, body: "Texto reportado en el e2e", updatedAt: now, lastActivityAt: now } });
  await prisma.forumReport.create({ data: { id: REPORTS[0], reporterId: MEMBERS[1], threadId: THREAD.id, reason: "Motivo uno", createdAt: new Date("2000-01-01T00:00:00Z") } });
  await prisma.forumReport.create({ data: { id: REPORTS[1], reporterId: MEMBERS[2], threadId: THREAD.id, reason: "Motivo dos", createdAt: new Date("2000-01-02T00:00:00Z") } });
});

test.afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

async function cleanUp() {
  await prisma.auditLog.deleteMany({ where: { entityId: { startsWith: "fmod-" } } });
  await prisma.forumThread.deleteMany({ where: { id: THREAD.id } });
  await prisma.forumMember.deleteMany({ where: { id: { in: [...MEMBERS] } } });
  await prisma.forumCategory.deleteMany({ where: { id: "fmod-cat" } });
}

test("an editor decides once for every report on a post, with the keyboard, and undoes it", async ({ context, page }) => {
  await context.addCookies([{ name: "admin_session", value: EDITOR_SESSION, url: BASE_URL }]);
  await page.goto("/admin/foro/reportes");

  const card = page.getByRole("article", { name: THREAD.title });
  const status = page.getByRole("status");
  const thread = () => prisma.forumThread.findUniqueOrThrow({ where: { id: THREAD.id } });
  const reports = () => prisma.forumReport.findMany({ where: { threadId: THREAD.id }, orderBy: { id: "asc" } });
  const more = card.getByRole("button", { name: "Más opciones para la pregunta de Autora E2E" });

  await expect(card.getByText("2 reportes")).toBeVisible();
  await expect(card.getByText("Motivo uno")).toBeVisible();
  await expect(card.getByText("Motivo dos")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Foro" }).getByRole("link", { name: "Categorías" })).toHaveCount(0);

  // One more arrives while the editor reads: it was not on the card, so the decision leaves it open.
  await prisma.forumReport.create({ data: { id: "fmod-report-3", reporterId: "fmod-author", threadId: THREAD.id, reason: "Motivo tres", createdAt: new Date("2000-01-03T00:00:00Z") } });
  await card.getByRole("button", { name: "Ocultar la pregunta de Autora E2E" }).focus();
  await page.keyboard.press("Enter");
  await expect(status.getByText("Pregunta oculta")).toBeVisible();
  await expect(card.getByText("Motivo tres")).toBeVisible();
  await expect(card.getByText("Motivo uno")).toHaveCount(0);
  expect((await reports()).map((report) => report.status)).toEqual(["RESOLVED", "RESOLVED", "OPEN"]);
  expect((await thread()).hiddenAt).toEqual((await reports())[0]!.resolvedAt);

  // The way back, without leaving the keyboard.
  await page.keyboard.press("Control+z");
  await expect(status.getByText("Decisión deshecha")).toBeVisible();
  await expect(card.getByText("3 reportes")).toBeVisible();
  expect((await reports()).map((report) => [report.status, report.resolvedBy])).toEqual(Array(3).fill(["OPEN", null]));
  expect((await thread()).hiddenAt).toBeNull();
  expect((await prisma.auditLog.findMany({ where: { entityId: THREAD.id }, orderBy: { at: "asc" } })).map((entry) => entry.action)).toEqual(["forum.thread.hide", "forum.thread.unhide"]);
  expect(await prisma.auditLog.count({ where: { entityId: REPORTS[0], action: { in: ["forum.report.resolve", "forum.report.reopen"] } } })).toBe(2);

  // Suspending asks first; its undo gives the account back.
  await more.click();
  await card.getByRole("button", { name: "Suspender a Autora E2E" }).click();
  await card.getByRole("button", { name: "Suspender", exact: true }).click();
  await expect(status.getByText("Autora E2E ya no entra al foro")).toBeVisible();
  await status.getByRole("button", { name: "Deshacer" }).click();
  await expect(status.getByText("Cuenta reactivada. Tendrá que iniciar sesión otra vez")).toBeVisible();
  expect((await prisma.forumMember.findUniqueOrThrow({ where: { id: "fmod-author" } })).status).toBe("ACTIVE");

  // Resolved without hiding, with a note, it goes to Revisados with who decided.
  await more.click();
  await card.getByRole("button", { name: "Nota para el equipo" }).click();
  await card.getByLabel("Nota para el equipo").fill("Ya se habló");
  await more.click();
  await card.getByRole("button", { name: "Resolver sin ocultar" }).click();
  await expect(status.getByText("Reportes resueltos")).toBeVisible();
  await expect(card).toHaveCount(0);

  await page.getByRole("link", { name: "Revisados" }).click();
  await expect(card.getByText("Nota Ya se habló")).toBeVisible();
  await expect(card.getByText("Resuelto", { exact: true })).toBeVisible();
  await expect(card.getByText(/hace un momento$/).last()).toBeVisible();
  await expect(card.getByRole("button", { name: /^Ocultar/ })).toHaveCount(0);
});

test("an administrator gets the link to the categories", async ({ page }) => {
  expect(PASSWORD, "run the suite with `npm run e2e`").not.toBe("");
  await page.goto("/login");
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/foro/reportes");
  await page.getByRole("link", { name: "Categorías" }).click();
  await expect(page).toHaveURL(/\/admin\/foro\/categorias$/);
});
