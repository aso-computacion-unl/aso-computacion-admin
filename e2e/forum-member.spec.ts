import { createPrismaClient } from "@/infrastructure/prisma/create-client";
import { expect, test, type Browser, type BrowserContext } from "@playwright/test";

import { FORUM_SESSION_SECRET as SECRET, plantForumMemberSession, type PlantedForumMemberSession } from "./support/forum-session";
import { E2E_ORIGIN } from "./support/app-origin";

/*
 * The signed-in forum, through the real UI and the real database. Opt-in: a forum session cannot be
 * obtained without a real Google account, so this suite plants one (a member and a session row, and the
 * signed cookie) and therefore needs the app to know the signing secret:
 *
 *   FORUM_SESSION_SECRET=<at least 32 characters> npm run e2e
 *
 * Without the variable the whole file is skipped. The harness then also sets FORUM_ALLOWED_EMAIL_DOMAIN (the
 * members here are @unl.edu.ec, and registering for an event needs the domain), but never a Google client, so
 * the login stays off and forum.spec.ts still sees "unavailable".
 */
const BASE_URL = E2E_ORIGIN;
const SCREENSHOT_DIR = process.env.FORUM_E2E_SHOTS;
const prisma = createPrismaClient(process.env.DATABASE_URL);
const now = new Date();
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

let member: PlantedForumMemberSession;

test.skip(!SECRET, "set FORUM_SESSION_SECRET to run the signed-in forum suite");

test.beforeAll(async () => {
  if (!SECRET) return;

  // Starts from its own rows only, so the spec can run again against the same database (`--repeat-each`).
  await prisma.forumThread.deleteMany({ where: { categoryId: "c-prog" } });
  await prisma.forumSession.deleteMany({ where: { memberId: { in: ["m1", "m2"] } } });
  await prisma.forumMember.deleteMany({ where: { id: { in: ["m1", "m2"] } } });
  await prisma.forumCategory.deleteMany({ where: { id: "c-prog" } });

  member = await plantForumMemberSession(prisma, { memberId: "m1", sessionId: "s1", displayName: "Daniela P." });
  await prisma.forumMember.create({ data: { id: "m2", email: "m2@unl.edu.ec", googleSub: "sub-m2", displayName: "Mateo R." } });
  await prisma.forumCategory.create({ data: { id: "c-prog", slug: "programacion", name: "Programación", description: "Código y errores", sortOrder: 0, updatedAt: now } });

  const thread = (id: string, title: string, over: Record<string, unknown> = {}) =>
    prisma.forumThread.create({ data: { id, categoryId: "c-prog", authorId: "m2", title, body: "Mi programa revienta al final.\n\n```\nfree(nodo);\n```", createdAt: ago(120), updatedAt: ago(120), lastActivityAt: ago(12), ...over } });

  await thread("t-solved", "Segmentation fault al liberar la lista");
  await prisma.forumReply.create({ data: { id: "r-best", threadId: "t-solved", authorId: "m1", body: "Guarde el siguiente **antes** de liberar.", createdAt: ago(60), updatedAt: ago(60) } });
  await prisma.forumThread.update({ where: { id: "t-solved" }, data: { bestReplyId: "r-best" } });
  await thread("t-open", "¿Cómo configuro WSL2?");
  await thread("t-locked", "Ideas para el hackatón", { lockedAt: ago(5) });
  await thread("t-mine", "Mi duda sobre punteros", { authorId: "m1" });
  await prisma.forumReply.create({ data: { id: "r-help", threadId: "t-mine", authorId: "m2", body: "Revise el **orden** de los `free`.", createdAt: ago(30), updatedAt: ago(30) } });
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

async function memberContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, baseURL: BASE_URL });

  await context.addCookies([member.cookie]);

  return context;
}

test("every member screen fits a 375 px phone, and the Abiertos / Resueltos tabs split the threads", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();

  for (const path of ["/foro", "/foro?categoria=programacion", "/foro/hilo/t-solved", "/foro/hilo/t-locked", "/foro/c/programacion/nuevo", "/foro/hilo/does-not-exist"]) {
    await page.goto(path);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

    expect(overflow, path).toBeLessThanOrEqual(0);
    if (SCREENSHOT_DIR) await page.screenshot({ path: `${SCREENSHOT_DIR}/${path.replace(/\W+/g, "_")}.png`, fullPage: true });
  }

  // The old category URL lands on the home list with that category active.
  await page.goto("/foro/c/programacion");
  await expect(page).toHaveURL(/\/foro\?categoria=programacion$/);
  await expect(page.getByRole("link", { name: /¿Cómo configuro WSL2\?/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Segmentation fault/ })).toHaveCount(0);

  await page.getByRole("link", { name: /Resueltos/ }).click();
  await expect(page).toHaveURL(/\/foro\?categoria=programacion&estado=resueltos$/);
  await expect(page.getByRole("link", { name: /Segmentation fault/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /¿Cómo configuro WSL2\?/ })).toHaveCount(0);

  // The home is the same list across categories, with the same tabs.
  await page.goto("/foro");
  await expect(page.getByRole("heading", { level: 1, name: "Hilos" })).toBeVisible();
  await expect(page.getByRole("link", { name: /¿Cómo configuro WSL2\?/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Segmentation fault/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Resueltos/ }).click();
  await expect(page).toHaveURL(/\/foro\?estado=resueltos$/);
  await expect(page.getByRole("link", { name: /Segmentation fault/ })).toBeVisible();

  // An open thread says so in words, like a solved one.
  await page.goto("/foro/hilo/t-open");
  await expect(page.getByText("Abierto", { exact: true })).toBeVisible();

  await page.goto("/foro/hilo/t-locked");
  await expect(page.getByText("Hilo cerrado por la moderación")).toBeVisible();
  await expect(page.getByLabel("Su respuesta")).toHaveCount(0);

  await context.close();
});

test("D8 / F4: the forum is only the forum: no Inscripciones link in its pages, on a phone or wide, and /foro/eventos leads out to the registrations", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();
  const noRegistrations = async (path: string) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // S12: the pill header carries the site's links (the landing's Inicio and Inscripciones); the forum itself has none.
    await expect(page.getByRole("main").getByRole("link", { name: /Inscripciones/ }), path).toHaveCount(0);
    await expect(page.locator('a[href^="/inscripciones"], a[href^="/foro/eventos"]'), path).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Eventos", exact: true }), path).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Eventos" }), path).toHaveCount(0);
  };

  // Wide: the index holds the thread filters and the categories, nothing about events.
  await page.setViewportSize({ width: 1440, height: 900 });
  await noRegistrations("/foro");
  await expect(page.getByRole("navigation", { name: "Estado de los hilos" }).first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Categoría" }).first()).toBeVisible();
  await noRegistrations("/foro/hilo/t-open");
  await noRegistrations("/foro/c/programacion/nuevo");

  // S12: every forum page sits under the same pill, with the site's links and «Foro» current.
  for (const path of ["/foro", "/foro/hilo/t-open", "/foro/c/programacion/nuevo", "/foro/no-existe"]) {
    await page.goto(path);
    const site = page.getByRole("banner").getByRole("navigation", { name: "Sitio" });

    await expect(site.getByRole("link", { name: "Inicio" }), path).toHaveAttribute("href", "https://aso-computacion-landing.pages.dev/");
    await expect(site.getByRole("link", { name: "Inscripciones" }), path).toHaveAttribute("href", "https://aso-computacion-landing.pages.dev/#inscripciones");
    await expect(site.getByRole("link", { name: "Foro" }), path).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("banner").getByRole("button", { name: /^Menú de cuenta/ }), path).toBeVisible();
  }

  // Phone: the filters on top of the list carry no registrations row either.
  await page.setViewportSize({ width: 375, height: 812 });
  await noRegistrations("/foro");

  // S12 (artboard 03): on a phone the index folds into one row that opens the same index.
  const fold = page.locator("details").filter({ has: page.locator("summary", { hasText: "Categoría" }) });
  await expect(fold.getByRole("link", { name: /Programación/ })).toBeHidden();
  await fold.locator("summary").click();
  await fold.getByRole("link", { name: /Programación/ }).click();
  await expect(page).toHaveURL(/\/foro\?categoria=programacion$/);
  await expect(page.locator("summary", { hasText: "Categoría" })).toContainText("Programación ·");

  // The old list address leaves the forum for the registrations, which are not a forum screen: no forum bar. The member
  // is named there by the registrations' own account menu (inscripciones-acceso S2), never as the forum.
  await page.goto("/foro/eventos");
  await expect(page).toHaveURL(/\/inscripciones$/);
  await expect(page.getByRole("heading", { level: 1, name: "Hola, Daniela." })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "ASO Computación Inscripciones, inicio" })).toBeVisible();
  await expect(page.getByRole("banner")).not.toContainText(/foro/i);

  await context.close();
});

test("a member edits their own thread and reply, which then read «editado», and reacts to an opening post (D2)", async ({ browser }) => {
  await prisma.forumThread.create({
    data: { id: "t-edit", categoryId: "c-prog", authorId: "m1", title: "Duda sobre malloc", body: "¿Cuándo libero?", createdAt: ago(90), updatedAt: ago(90), lastActivityAt: ago(80) },
  });
  await prisma.forumReply.create({ data: { id: "r-edit-mine", threadId: "t-edit", authorId: "m1", body: "Me respondo: con free.", createdAt: ago(85), updatedAt: ago(85) } });
  await prisma.forumReply.create({ data: { id: "r-edit-other", threadId: "t-edit", authorId: "m2", body: "Al terminar de usarlo.", createdAt: ago(80), updatedAt: ago(80) } });
  const context = await memberContext(browser);
  const page = await context.newPage();

  await page.goto("/foro/hilo/t-edit");
  // Only the member's own posts offer «Editar»: the opening post and their reply, not Mateo's.
  await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(2);
  await expect(page.locator("#respuesta-r-edit-other").getByRole("button", { name: "Editar" })).toHaveCount(0);
  await expect(page.getByText("editado")).toHaveCount(0);

  // The opening post: title and text.
  const opening = page.locator("article").first();
  await opening.getByRole("button", { name: "Editar" }).click();
  await opening.getByLabel("Título").fill("Duda sobre malloc y free");
  await opening.getByLabel("Texto del hilo").fill("¿Cuándo libero la memoria?");
  await opening.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Duda sobre malloc y free" })).toBeVisible();
  await expect(opening).toContainText("¿Cuándo libero la memoria?");
  await expect(opening).toContainText("editado");

  // Their reply: the text only.
  const mine = page.locator("#respuesta-r-edit-mine");
  await mine.getByRole("button", { name: "Editar" }).click();
  await mine.getByLabel("Su respuesta").fill("Me respondo: con free, una sola vez.");
  await mine.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(mine).toContainText("Me respondo: con free, una sola vez.");
  await expect(mine).toContainText("editado");
  await expect.poll(async () => (await prisma.forumReply.findUnique({ where: { id: "r-edit-mine" } }))?.editedAt).not.toBeNull();
  // Mateo's reply is untouched.
  expect(await prisma.forumReply.findUnique({ where: { id: "r-edit-other" } })).toMatchObject({ body: "Al terminar de usarlo.", editedAt: null });

  // «Me sirvió» on someone else's opening post.
  await page.goto("/foro/hilo/t-open");
  const helpful = page.locator("article").first().getByRole("button", { name: /Me sirvió/ });
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => prisma.forumReaction.count({ where: { threadId: "t-open", memberId: "m1" } })).toBe(1);
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => prisma.forumReaction.count({ where: { threadId: "t-open", memberId: "m1" } })).toBe(0);

  // A locked thread offers no edit, even on the member's own posts.
  await page.goto("/foro/hilo/t-locked");
  await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(0);

  await context.close();
});

test("S11: a solved thread lifts its best answer under the question, and the reply pill leads to the form and steps aside while it is on screen", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();

  // The pill is for wide screens: a phone has «Responder» in its bottom bar (forum-tab-bar.spec.ts).
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto("/foro/hilo/t-solved");
  // The best answer sits in its sheet between the question and the conversation; its row there only points up.
  const sheet = page.locator("#mejor");
  await expect(sheet).toContainText("Guarde el siguiente antes de liberar.");
  await expect(page.locator("#respuesta-r-best")).not.toContainText("Guarde el siguiente");
  await page.locator("#respuesta-r-best").getByRole("link", { name: "Verla arriba ↑" }).click();
  await expect(sheet).toBeInViewport();

  // Here the form is on screen too, so the pill has stepped aside; back at the top it floats again.
  const pill = page.getByRole("link", { name: /Responder a Mateo R\./ });
  await expect(page.getByLabel("Su respuesta")).toBeInViewport();
  await expect(pill).toBeHidden();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(pill).toBeVisible();

  // It is reachable by keyboard, lands the caret in the reply box, and leaves while the form is on screen.
  await pill.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Su respuesta")).toBeFocused();
  await expect(page.getByLabel("Su respuesta")).toBeInViewport();
  await expect(pill).toBeHidden();

  // A locked thread takes no replies: no pill.
  await page.goto("/foro/hilo/t-locked");
  await expect(page.getByRole("link", { name: /Responder a/ })).toHaveCount(0);

  await context.close();
});

test("a member reacts to a reply, marks the best answer of their thread and reports someone else's post", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();

  // «Me sirvió» is a toggle that survives a reload.
  await page.goto("/foro/hilo/t-mine");
  // The opening post has its own «Me sirvió» (D2): this one is the reply's.
  const reply = page.locator("#respuesta-r-help");
  const helpful = reply.getByRole("button", { name: /Me sirvió/ });
  await expect(helpful).toHaveAttribute("aria-pressed", "false");
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
  await expect(helpful).toContainText("1");
  // The button answers before the server does: wait for the row before leaving the page.
  await expect.poll(() => prisma.forumReaction.count({ where: { replyId: "r-help" } })).toBe(1);
  await page.reload();
  await expect(reply.getByRole("button", { name: /Me sirvió/ })).toHaveAttribute("aria-pressed", "true");
  await reply.getByRole("button", { name: /Me sirvió/ }).click();
  await expect(reply.getByRole("button", { name: /Me sirvió/ })).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => prisma.forumReaction.count({ where: { replyId: "r-help" } })).toBe(0);

  // The author of the thread marks the best answer and takes the mark back. Their own post has no «Reportar».
  await expect(page.getByRole("button", { name: "Reportar" })).toHaveCount(1);
  await page.getByRole("button", { name: "Marcar como mejor respuesta" }).click();
  await expect(page.getByRole("link", { name: "Resuelto" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /^Mejor respuesta/ })).toBeVisible();
  await page.getByRole("button", { name: "Quitar de mejor respuesta" }).click();
  await expect(page.getByRole("button", { name: "Marcar como mejor respuesta" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Resuelto" })).toHaveCount(0);

  // Reporting someone else's thread: a reason, a note, a confirmation; a second report is told as already sent.
  await page.goto("/foro/hilo/t-open");
  await expect(page.getByRole("button", { name: "Marcar como mejor respuesta" })).toHaveCount(0);
  await page.getByRole("button", { name: "Reportar" }).click();
  await page.getByLabel("Motivo").selectOption({ label: "Fuera de tema" });
  await page.getByLabel("Nota (opcional)").fill("No tiene que ver con programación");
  await page.getByRole("button", { name: "Enviar reporte" }).click();
  await expect(page.getByText("Reporte enviado. La moderación lo revisará.")).toBeVisible();
  expect(await prisma.forumReport.findMany({ where: { threadId: "t-open" }, select: { reporterId: true, reason: true, status: true } })).toEqual([
    { reporterId: "m1", reason: "Fuera de tema: No tiene que ver con programación", status: "OPEN" },
  ]);

  await page.reload();
  await page.getByRole("button", { name: "Reportar" }).click();
  await page.getByRole("button", { name: "Enviar reporte" }).click();
  await expect(page.getByText("Ya reportó esta publicación. La moderación la revisará.")).toBeVisible();
  expect(await prisma.forumReport.count({ where: { threadId: "t-open" } })).toBe(1);

  await context.close();
});

test("an admin creates a category in the panel, a member sees it on /foro, and a category with threads cannot be deleted", async ({ browser }) => {
  const adminContext = await browser.newContext({ baseURL: BASE_URL });
  const admin = await adminContext.newPage();

  await admin.goto("/login");
  await admin.getByLabel("Contraseña").fill(process.env.ADMIN_PASSWORD ?? "");
  await admin.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(admin).toHaveURL(/\/admin$/);

  // The categories are a small link inside the Foro area; the URL is the stable way in.
  await admin.goto("/admin/foro/categorias");
  await expect(admin).toHaveURL(/\/admin\/foro\/categorias$/);
  await expect(admin.getByRole("heading", { level: 1, name: "Categorías del foro" })).toBeVisible();
  await expect(admin.getByRole("link", { name: "Editar: Programación" })).toBeVisible();

  // An empty name is told next to its field; a valid one is saved and the list comes back with it.
  await admin.getByRole("link", { name: "Nueva categoría" }).first().click();
  await admin.getByRole("button", { name: "Crear categoría" }).click();
  await expect(admin.getByLabel("Nombre", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await admin.getByLabel("Nombre", { exact: true }).fill("Eventos del e2e");
  await admin.getByLabel("Descripción (opcional)").fill("Charlas y talleres");
  await admin.getByRole("button", { name: "Crear categoría" }).click();
  await expect(admin).toHaveURL(/\/admin\/foro\/categorias$/);
  await expect(admin.getByText("Categoría creada.")).toBeVisible();
  await expect(admin.getByRole("link", { name: "Editar: Eventos del e2e" })).toBeVisible();
  expect(await prisma.forumCategory.findUnique({ where: { slug: "eventos-del-e2e" }, select: { name: true, description: true } })).toEqual({ name: "Eventos del e2e", description: "Charlas y talleres" });

  // The student sees it in the forum without any seed or SQL.
  const memberCtx = await memberContext(browser);
  const member = await memberCtx.newPage();

  // S12: each category is an entry of the index, named with its number, its count and what it is for; on this phone the
  // index is folded into the «Categoría» row.
  const index = member.getByRole("navigation", { name: "Categoría" });

  await member.goto("/foro");
  await member.locator("summary", { hasText: "Categoría" }).click();
  await expect(index.getByRole("link", { name: /Eventos del e2e/ })).toBeVisible();

  // Renaming shows in the forum too.
  await admin.getByRole("link", { name: "Editar: Eventos del e2e" }).click();
  await admin.getByLabel("Nombre", { exact: true }).fill("Eventos y charlas");
  await admin.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(admin.locator('[data-slot="form-feedback"]').getByText("Cambios guardados.")).toBeVisible();
  await member.reload();
  await member.locator("summary", { hasText: "Categoría" }).click();
  await expect(index.getByRole("link", { name: /Eventos y charlas/ })).toBeVisible();
  await expect(index.getByRole("link", { name: /Eventos del e2e/ })).toHaveCount(0);

  // A category that still has threads stays; an empty one goes.
  await admin.goto("/admin/foro/categorias");
  await admin.getByRole("button", { name: "Eliminar: Programación" }).click();
  await admin.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(admin.getByText("La categoría todavía tiene hilos y no se puede eliminar.")).toBeVisible();
  await admin.getByRole("button", { name: "No, conservar" }).click();

  await admin.getByRole("button", { name: "Eliminar: Eventos y charlas" }).click();
  await admin.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(admin.getByText("Categoría eliminada.")).toBeVisible();
  await expect(admin.getByRole("link", { name: "Editar: Eventos y charlas" })).toHaveCount(0);
  expect(await prisma.forumCategory.count({ where: { slug: "eventos-del-e2e" } })).toBe(0);

  await memberCtx.close();
  await adminContext.close();
});

test("a member publishes a thread and a reply, signs out, and a suspended member is refused", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();

  // Narrowed to the category by its URL, not by clicking its chip: at 375 px the category chips exist only while the forum has
  // two or more categories, which depends on what other specs left in the database (alone, this spec has just one).
  await page.goto("/foro?categoria=programacion");
  // The list header and the empty end of the list both offer it: the header one is the first.
  await page.getByRole("link", { name: "Nuevo hilo" }).first().click();
  await page.getByLabel("Título").fill("Hilo creado desde el e2e");
  await page.getByLabel("Texto (Markdown)").fill("Un texto con **negrita** y\n\n```js\nconsole.log(1);\n```");
  await expect(page.locator("pre").first()).toContainText("console.log(1);");
  await page.getByRole("button", { name: "Publicar hilo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hilo creado desde el e2e" })).toBeVisible();

  // The reply appears in the thread without leaving the page, and an empty one is refused next to its field.
  await page.getByLabel("Su respuesta").fill("Mi primera respuesta");
  await page.getByRole("button", { name: "Responder" }).click();
  await expect(page.getByText("Respuesta publicada.")).toBeVisible();
  await expect(page.getByText("Mi primera respuesta")).toBeVisible();
  await page.getByRole("button", { name: "Responder" }).click();
  await expect(page.getByLabel("Su respuesta")).toHaveAttribute("aria-invalid", "true");

  // The refused reply took the caret back to its field, and the phone's bottom bar waits for the writer to leave it.
  await page.getByRole("heading", { level: 1 }).click();
  await page.getByRole("button", { name: /^Menú de cuenta: Daniela P\./ }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("link", { name: "Entrar con Google" })).toBeVisible();

  // The same cookie again, for a member the moderation suspended in the meantime: the session no longer counts,
  // and the forum says why (D1).
  await context.addCookies([member.cookie]);
  await prisma.forumSession.update({ where: { id: "s1" }, data: { revokedAt: null } });
  await prisma.forumMember.update({ where: { id: "m1" }, data: { status: "SUSPENDED", suspendedAt: new Date() } });
  await page.goto("/foro");
  await expect(page.getByRole("heading", { name: "Su cuenta del foro está suspendida" })).toBeVisible();

  await context.close();
});
