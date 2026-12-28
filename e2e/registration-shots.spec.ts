import { readFileSync } from "node:fs";

import { Prisma } from "@/generated/prisma/client";
import { createPrismaClient } from "@/infrastructure/prisma/create-client";
import { expect, test, type Page } from "@playwright/test";

import { FORUM_SESSION_SECRET, plantForumMemberSession } from "./support/forum-session";
import { openForm } from "./support/turnstile";

/*
 * Every screen of the sign-ups at 1440 and 390 px, for a visual review: it takes pictures and checks only that nothing
 * scrolls sideways, at 320 px too. Runs only with `FORUM_E2E_SHOTS=<dir>` (as forum-member.spec.ts), with a member
 * session. `FORUM_E2E_PHOTO=<file.jpg>` stands in for the photos, which would come from Cloudinary.
 */
const SCREENSHOT_DIR = process.env.FORUM_E2E_SHOTS;
const PHOTO = process.env.FORUM_E2E_PHOTO;
const PREFIX = `rs-${Date.now().toString(36)}-`;
const prisma = createPrismaClient(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL);

test.skip(!SCREENSHOT_DIR || !FORUM_SESSION_SECRET, "set FORUM_E2E_SHOTS and FORUM_SESSION_SECRET to take the screenshots");
test.describe.configure({ timeout: 180_000 });

test.afterAll(async () => {
  await prisma.event.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.forumSession.deleteMany({ where: { memberId: { startsWith: PREFIX } } });
  await prisma.forumMember.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.$disconnect();
});

async function seedEvent(name: string, title: string, days: number, overrides: Partial<Prisma.EventUncheckedCreateInput> = {}, photo = true) {
  const id = `${PREFIX}${name}`;
  const date = new Date(new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10));

  await prisma.event.create({ data: { id, slug: id, title, date, hora: "09:00 - 11:00", lugar: "Laboratorio 2, Bloque 5", isPublished: true, registrationMode: "open", updatedAt: new Date(), ...overrides } });
  if (photo) await prisma.eventPhoto.create({ data: { id: `${id}-f`, eventId: id, url: `https://res.cloudinary.com/aso/image/upload/v1/${id}.jpg`, publicId: id, width: 1600, height: 1067, alt: "Estudiantes en la actividad", sortOrder: 0 } });

  return id;
}

async function shoot(page: Page, name: string) {
  for (const [width, height] of [[320, 640], [1440, 900], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${name} at ${width}px`).toBe(true);
    if (width === 320) continue;

    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/${name}-${width}.png` });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/${name}-${width}-completa.png`, fullPage: true });
  }
}

test("the screens of the sign-ups, for review", async ({ page, context }) => {
  if (PHOTO) await page.route("https://res.cloudinary.com/**", (route) => route.fulfill({ contentType: "image/jpeg", body: readFileSync(PHOTO) }));

  const git = await seedEvent("git", "Taller de Git y GitHub", 9, { registrationCapacity: 30, registrationDeadline: new Date(Date.now() + 7 * 86_400_000), description: "Aprende a guardar tu trabajo, a volver atrás y a trabajar en equipo sin pisarte.", para: "estudiantes de primer ciclo", highlights: ["Tu primer repositorio", "Ramas y conflictos", "Trabajo en equipo"] });
  const unl = await seedEvent("ia", "Charla: IA en la carrera", 14, { registrationMode: "unl", registrationCapacity: 60 });
  const free = await seedEvent("juegos", "Tarde de juegos de mesa", 16, { registrationMode: "none" }, false);
  const full = await seedEvent("web", "Taller de desarrollo web", 20, { registrationCapacity: 1 });
  const far = await seedEvent("hack", "Hackathon de fin de ciclo", 40, { registrationMode: "unl" });

  await seedEvent("cerrado", "Visita al centro de datos", 22, { registrationDeadline: new Date(Date.now() - 60_000) });
  await seedEvent("pasado", "Bienvenida a primer ciclo", -30);
  await prisma.eventRegistration.create({ data: { id: `${full}-r`, eventId: full, mode: "open", name: "Eva Mora", email: "eva@example.com", institution: "UNL", confirmedAt: new Date() } });

  await page.goto("/inscripciones");
  await shoot(page, "01-lista-visitante");
  await openForm(page, git);
  await shoot(page, "02-evento-formulario");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Conseguir entrada" }).click();
  await expect(page.getByText("Escribe tu nombre.")).toBeVisible();
  await shoot(page, "03-evento-errores");
  await page.getByLabel("Nombre completo").fill("Ana Pérez");
  await page.getByLabel("Correo").fill("ana@example.com");
  await page.getByLabel("Institución").fill("Universidad Nacional de Loja");
  await page.route("**/registrations", (route) => route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, confirm: "email" }) }), { times: 1 });
  await page.getByRole("button", { name: "Conseguir entrada" }).click();
  await expect(page.getByRole("heading", { name: "Revisa tu correo." })).toBeVisible();
  await shoot(page, "04-evento-revisa-correo");
  await page.goto(`/inscripciones/${free}`);
  await shoot(page, "05-evento-libre");
  await page.goto(`/inscripciones/${full}`);
  await shoot(page, "06-evento-agotado");
  await page.goto(`/inscripciones/${git}/confirmar?token=basura`);
  await shoot(page, "07-enlace-no-sirve");
  await page.goto("/inscripciones/no-existe");
  await shoot(page, "08-no-encontrada");

  const member = await plantForumMemberSession(prisma, { memberId: `${PREFIX}m`, displayName: "María Cuenca" });
  const mine = { mode: "unl" as const, name: "María Cuenca", email: member.email, confirmedAt: new Date() };

  await context.addCookies([member.cookie]);
  await page.goto(`/inscripciones/${unl}`);
  await shoot(page, "09-evento-unl");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Conseguir entrada" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ya tienes tu entrada." })).toBeVisible();
  await shoot(page, "10-entrada");
  await page.getByRole("button", { name: "Ya no puedo ir" }).click();
  await shoot(page, "11-cancelar");
  await prisma.eventRegistration.createMany({ data: [{ ...mine, id: `${far}-m`, eventId: far }, { ...mine, id: `${PREFIX}pasado-m`, eventId: `${PREFIX}pasado` }] });
  await page.goto("/inscripciones");
  await shoot(page, "12-inicio-con-sesion");
});
