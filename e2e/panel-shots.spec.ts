import { readFileSync } from "node:fs";

import { createPrismaClient } from "@/infrastructure/prisma/create-client";
import { expect, test, type Page } from "@playwright/test";

/*
 * Every screen of the panel at 1440 and 390 px, for a visual review: it takes pictures and checks only that nothing
 * scrolls sideways, at 320 px too. Runs only with `PANEL_E2E_SHOTS=<dir>`. `FORUM_E2E_PHOTO=<file.jpg>` stands in for
 * the photos, which would come from Cloudinary.
 */
const SCREENSHOT_DIR = process.env.PANEL_E2E_SHOTS;
const PHOTO = process.env.FORUM_E2E_PHOTO;
const PREFIX = `ps-${Date.now().toString(36)}-`;
const prisma = createPrismaClient(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL);
const inDays = (days: number) => new Date(new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10));
const now = new Date();

test.skip(!SCREENSHOT_DIR, "set PANEL_E2E_SHOTS to take the screenshots");
test.describe.configure({ timeout: 300_000 });

test.afterAll(async () => {
  const mine = { where: { id: { startsWith: PREFIX } } };

  await prisma.event.deleteMany(mine);
  await prisma.newsItem.deleteMany(mine);
  await prisma.faq.deleteMany(mine);
  await prisma.boardMember.deleteMany(mine);
  await prisma.forumThread.deleteMany(mine);
  await prisma.forumCategory.deleteMany(mine);
  await prisma.forumMember.deleteMany(mine);
  await prisma.$disconnect();
});

let shot = 0;

async function shoot(page: Page, name: string) {
  const id = `${String((shot += 1)).padStart(2, "0")}-${name}`;

  for (const [width, height] of [[320, 640], [1440, 900], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    const wide = await page.evaluate(() => {
      const root = document.documentElement;

      if (root.scrollWidth <= root.clientWidth) return [];

      return [...document.querySelectorAll("body *")].filter((element) => element.getBoundingClientRect().right > root.clientWidth + 1).map((element) => `${element.tagName}.${element.className}`);
    });

    expect.soft(wide, `${id} at ${width}px`).toEqual([]);
    if (width === 320) continue;

    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/${id}-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test("the screens of the panel, for review", async ({ page }) => {
  if (PHOTO) await page.route("https://res.cloudinary.com/**", (route) => route.fulfill({ contentType: "image/jpeg", body: readFileSync(PHOTO) }));

  const event = (name: string, title: string, days: number, more = {}) =>
    prisma.event.create({ data: { id: `${PREFIX}${name}`, slug: `${PREFIX}${name}`, title, type: "taller", date: inDays(days), hora: "15:00", lugar: "Laboratorio 2", isPublished: true, updatedAt: now, ...more } });

  await event("git", "Taller de Git y GitHub", 9, { registrationMode: "open", registrationCapacity: 30, description: "Aprende a guardar tu trabajo y a trabajar en equipo.", para: "todos los ciclos" });
  await event("ia", "Charla: IA en la carrera", 14, { type: "charla", registrationMode: "unl", registrationCapacity: 60 });
  await event("juegos", "Tarde de juegos de mesa", 16, { type: "comunidad" });
  await event("lleno", "Taller de desarrollo web", 20, { registrationMode: "open", registrationCapacity: 1 });
  await event("borrador", "Hackathon de fin de ciclo", 40, { isPublished: false });
  await event("pasado", "Bienvenida a primer ciclo", -30);
  await prisma.eventPhoto.create({ data: { id: `${PREFIX}f`, eventId: `${PREFIX}git`, url: "https://res.cloudinary.com/aso/image/upload/v1/a.jpg", publicId: `${PREFIX}f`, width: 1600, height: 1067, alt: "Estudiantes en el laboratorio", sortOrder: 0 } });
  const person = (eventName: string, index: number, name: string, career: string | null, mode: "open" | "unl" = "open") =>
    prisma.eventRegistration.create({ data: { id: `${PREFIX}${eventName}-${index}`, eventId: `${PREFIX}${eventName}`, mode, name, email: `persona${index}@example.com`, institution: mode === "open" ? "Universidad Nacional de Loja" : null, career, semester: career ? 3 : null, confirmedAt: now } });

  for (const [index, name] of ["Ana Pérez", "Luis Mora", "Camila Torres", "Diego Ruiz", "Sofía Jaramillo", "Mateo Cueva"].entries()) await person("git", index, name, index % 2 ? null : "Computación");
  await person("lleno", 0, "Eva Mora", null);
  await prisma.newsItem.create({ data: { id: `${PREFIX}n1`, slug: `${PREFIX}n1`, title: "Abren las prácticas de verano", summary: "Diez empresas de Loja buscan estudiantes.", body: "Diez empresas buscan estudiantes.\n\n- Lleva tu hoja de vida\n- Escribe antes del viernes", publishedAt: inDays(-3), isPublished: true, updatedAt: now } });
  await prisma.newsItem.create({ data: { id: `${PREFIX}n2`, slug: `${PREFIX}n2`, title: "Nueva directiva", summary: "Conoce al equipo.", body: "Texto", publishedAt: inDays(-1), updatedAt: now } });
  for (const [index, question] of ["¿Quién puede ser parte de la ASO?", "¿Cómo me entero de los talleres?", "¿Cuesta algo?"].entries())
    await prisma.faq.create({ data: { id: `${PREFIX}q${index}`, question, answer: "Cualquier estudiante de la carrera.", sortOrder: index, isPublished: index < 2, updatedAt: now } });
  for (const [index, name] of ["María Cuenca", "Pablo Ortega"].entries())
    await prisma.boardMember.create({ data: { id: `${PREFIX}b${index}`, name, role: index ? "Vicepresidencia" : "Presidencia", sortOrder: index, updatedAt: now } });

  await page.goto("/login");
  await page.getByLabel("Contraseña").fill(process.env.ADMIN_PASSWORD ?? "");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await shoot(page, "inicio");

  const visit = async (path: string, name: string) => {
    await page.goto(path, { waitUntil: "networkidle" });
    await shoot(page, name);
  };

  await visit("/admin/events", "actividades");
  await page.goto("/admin/events/new", { waitUntil: "networkidle" });
  await page.getByLabel("Título").fill("Taller de Figma");
  await shoot(page, "crear-paso-1");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Fecha").fill(inDays(12).toISOString().slice(0, 10));
  await page.getByLabel("Hora").fill("15:00");
  await page.getByLabel("Lugar").fill("Laboratorio 2");
  await shoot(page, "crear-paso-2");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: "Sí, con entrada" }).check();
  await page.getByLabel("Cupos").fill("30");
  await shoot(page, "crear-paso-3");
  await page.getByRole("button", { name: "Continuar" }).click();
  await shoot(page, "crear-paso-4");
  page.on("dialog", (dialog) => void dialog.accept());

  await visit(`/admin/events/${PREFIX}git/edit`, "actividad-editar");
  await visit("/admin/registrations", "inscritos");
  await visit(`/admin/registrations?evento=${PREFIX}git`, "inscritos-lista");
  await visit(`/admin/registrations?evento=${PREFIX}ia`, "inscritos-vacio");
  await visit(`/admin/registrations/${PREFIX}git/edit`, "cupos-y-cierre");
  await visit("/admin/news", "novedades");
  await visit(`/admin/news/${PREFIX}n1/edit`, "novedad-editar");
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await shoot(page, "vista-antes-de-publicar");
  await visit("/admin/faqs", "preguntas");
  await page.getByRole("link", { name: "Agregar" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await shoot(page, "pregunta-en-dialogo");
  await visit(`/admin/faqs/${PREFIX}q0/edit`, "pregunta-editar");
  await visit("/admin/board", "directiva");
  await visit(`/admin/board/${PREFIX}b0/edit`, "persona-editar");
  await visit("/admin/pillars", "que-hacemos-vacio");
  await visit("/admin/sponsors/new", "aliado-nuevo");
  await visit("/admin/socials/new", "red-nueva");
  await visit("/admin/settings", "textos");
  await visit("/admin/usuarios", "equipo");
  await visit("/admin/sesiones", "sesiones");
  await visit("/admin/registro", "historial");
  await visit("/admin/papelera", "papelera");
  await visit("/admin/papelera/imagenes", "imagenes");
  await visit("/admin/no-existe", "no-encontrada");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await shoot(page, "buscador");
});

test("the forum screens, for review", async ({ page }) => {
  const id = (name: string) => `${PREFIX}${name}`;
  const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);
  const people = ["Sofía Ochoa", "Emily Castillo", "Paola Jiménez", "Kevin Loaiza", "María Guamán", "Bryan Sarango", "Daniela Paz", "Mateo Ríos", "Lucía Armijos", "Ana Torres", "Carlos Vélez"];

  for (const [index, name] of people.entries())
    await prisma.forumMember.create({ data: { id: id(`m${index}`), email: `${name.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, "").replace(" ", ".")}@unl.edu.ec`, googleSub: id(`s${index}`), displayName: name, createdAt: ago(index), ...(index === 4 ? { status: "SUSPENDED" as const, suspendedAt: ago(5) } : {}) } });
  for (const [index, [name, description]] of ([["Materias", "Lo que no quedó claro en clase, tareas y exámenes."], ["Equipos", "Busca gente para un proyecto, un concurso o estudiar."], ["Propuestas", "Lo que te gustaría que haga la ASO."]] as const).entries())
    await prisma.forumCategory.create({ data: { id: id(`c${index}`), slug: id(`c${index}`), name, description, sortOrder: index, updatedAt: now } });

  const thread = (name: string, author: number, category: number, title: string, body: string, more = {}) =>
    prisma.forumThread.create({ data: { id: id(name), categoryId: id(`c${category}`), authorId: id(`m${author}`), title, body, createdAt: ago(120), updatedAt: now, lastActivityAt: now, ...more } });
  const report = (name: string, reporter: number, reason: string, more = {}) => prisma.forumReport.create({ data: { id: id(name), reporterId: id(`m${reporter}`), reason, createdAt: ago(20), ...more } });

  await thread("t1", 0, 0, "Horario de los laboratorios en enero", "¿Alguien sabe si abren los sábados?");
  await thread("t2", 5, 1, "Grupo de estudio para Bases de Datos", "Nos juntamos los martes.", { lockedAt: ago(3) });
  await thread("t3", 7, 0, "Vendo apuntes de todas las materias, escríbeme al privado", `${"Tengo apuntes de todos los ciclos, con ejercicios resueltos y exámenes anteriores. ".repeat(6)}Precio por interno.`);
  await prisma.forumReply.create({ data: { id: id("r1"), threadId: id("t2"), authorId: id("m1"), body: "¿Puedo ir aunque esté en un ciclo menor?", createdAt: ago(70), updatedAt: now } });
  await report("p1", 2, "Otro motivo: Ya existe una pregunta igual.", { threadId: id("t1"), createdAt: ago(30) });
  await report("p2", 3, "Fuera de tema", { replyId: id("r1"), createdAt: ago(4) });
  await report("p3", 0, "Spam", { threadId: id("t3") });
  await report("p4", 8, "Spam: vende cosas en cada hilo", { threadId: id("t3"), createdAt: ago(2) });

  await page.goto("/login");
  await page.getByLabel("Contraseña").fill(process.env.ADMIN_PASSWORD ?? "");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const card = page.getByRole("article", { name: /^Vendo apuntes/ });
  const more = card.getByRole("button", { name: /^Más opciones/ });

  await page.goto("/admin/foro/reportes", { waitUntil: "networkidle" });
  await shoot(page, "foro-por-revisar");
  await page.getByRole("button", { name: /^Más opciones/ }).first().click();
  await shoot(page, "foro-mas-opciones");
  await page.keyboard.press("Escape");
  await more.click();
  await card.getByRole("button", { name: "Nota para el equipo" }).click();
  await card.getByLabel("Nota para el equipo").fill("Ya se le avisó en octubre");
  await shoot(page, "foro-nota");
  await page.getByRole("button", { name: /^Más opciones/ }).first().click();
  await page.getByRole("button", { name: "Suspender a Sofía Ochoa" }).click();
  await shoot(page, "foro-suspender");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await card.getByRole("button", { name: /^Ocultar/ }).click();
  await expect(page.getByText("Pregunta oculta")).toBeVisible();
  await shoot(page, "foro-deshacer");
  await page.getByRole("button", { name: /^Dejar la pregunta/ }).click();
  await expect(page.getByText("Se queda en el foro")).toBeVisible();

  for (const [path, name] of [["/admin/foro/reportes?estado=cerrados", "foro-revisados"], ["/admin/foro/miembros", "foro-miembros"], ["/admin/foro/miembros?q=nadie", "foro-miembros-sin-resultado"], ["/admin/foro/categorias", "foro-categorias"]] as const) {
    await page.goto(path, { waitUntil: "networkidle" });
    await shoot(page, name);
  }
  await page.getByRole("link", { name: "Editar: Equipos" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await shoot(page, "foro-categoria-en-dialogo");
  await page.goto("/admin/foro/categorias/new", { waitUntil: "networkidle" });
  await shoot(page, "foro-categoria-nueva");
  await prisma.forumReport.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await page.goto("/admin/foro/reportes", { waitUntil: "networkidle" });
  await shoot(page, "foro-al-dia");
});
