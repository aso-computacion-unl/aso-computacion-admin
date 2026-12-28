import { createPrismaClient } from "@/infrastructure/prisma/create-client";
import { expect, test, type Browser, type BrowserContext } from "@playwright/test";

import { FORUM_SESSION_SECRET as SECRET, plantForumMemberSession } from "./support/forum-session";
import { E2E_ORIGIN } from "./support/app-origin";

/*
 * F4 / F5 (docs/JOURNEYS.md): browsing the thread list at its edges, through the browser as a signed-in member.
 *   - the empty states of a category (nothing at all, nothing unanswered, nothing resolved) and their way out;
 *   - paging: 8 questions a page, and a page past the end shows the last one;
 *   - searching: titles and visible replies, with the tab and the category, and the ways on from an empty search;
 *   - an unknown category, an unknown or hidden thread and any other /foro address are a 404 inside the forum.
 * (The empty states of the whole forum, "El foro todavía no tiene categorías.", need a database with no category at all, which
 * a shared e2e database never is; they are covered by the unit test of the forum home page.)
 *
 * Opt-in like forum-member.spec.ts (a planted member session needs the signing secret):
 *
 *   FORUM_SESSION_SECRET=<at least 32 characters> npm run e2e
 *
 * Every row carries the `fb-` prefix and the categories are narrowed to by their own slug, so what other specs left
 * behind never gets in the way; the spec removes its rows at the end.
 */
const BASE_URL = E2E_ORIGIN;
const prisma = createPrismaClient(process.env.DATABASE_URL);
const now = new Date();
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

const MEMBER_ID = "fb-member";
const CATEGORIES = {
  empty: { id: "fb-cat-empty", slug: "fb-vacia", name: "Vacía FB" },
  solved: { id: "fb-cat-solved", slug: "fb-resueltos", name: "Resueltos FB" },
  open: { id: "fb-cat-open", slug: "fb-abiertos", name: "Abiertos FB" },
  long: { id: "fb-cat-long", slug: "fb-larga", name: "Larga FB" },
} as const;
const PAGE_SIZE = 8;
const LONG_THREADS = PAGE_SIZE + 5;
const HIDDEN_THREAD = "fb-t-hidden";

test.skip(!SECRET, "set FORUM_SESSION_SECRET to run the signed-in forum suite");

test.beforeAll(async () => {
  if (!SECRET) return;

  await cleanUp();
  await prisma.forumMember.create({ data: { id: "fb-author", email: "fb-author@unl.edu.ec", googleSub: "sub-fb-author", displayName: "Autor FB" } });

  let order = 80;

  for (const category of Object.values(CATEGORIES)) {
    await prisma.forumCategory.create({ data: { ...category, description: `Categoría ${category.name}`, sortOrder: order++, updatedAt: now } });
  }

  const thread = (id: string, categoryId: string, title: string, minutes: number, over: Record<string, unknown> = {}) =>
    prisma.forumThread.create({ data: { id, categoryId, authorId: "fb-author", title, body: "Cuerpo del hilo.", createdAt: ago(minutes), updatedAt: ago(minutes), lastActivityAt: ago(minutes), ...over } });

  // A category whose only thread is solved, one whose only thread is open, and one with a page and a bit.
  await thread("fb-t-solved", CATEGORIES.solved.id, "Hilo resuelto FB", 30);
  await prisma.forumReply.create({ data: { id: "fb-r-best", threadId: "fb-t-solved", authorId: "fb-author", body: "La respuesta.", createdAt: ago(20), updatedAt: ago(20) } });
  await prisma.forumThread.update({ where: { id: "fb-t-solved" }, data: { bestReplyId: "fb-r-best" } });
  await thread("fb-t-open", CATEGORIES.open.id, "Hilo abierto FB", 30);
  // Newest first: "Larga 01" is the most recent, "Larga 13" the oldest, so page 2 holds 09 to 13.
  for (let index = 1; index <= LONG_THREADS; index++) {
    await thread(`fb-t-long-${index}`, CATEGORIES.long.id, `Larga ${String(index).padStart(2, "0")}`, 100 + index);
  }
  await thread(HIDDEN_THREAD, CATEGORIES.open.id, "Hilo oculto FB", 40, { hiddenAt: ago(5) });
});

test.afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

async function cleanUp() {
  const categoryIds = Object.values(CATEGORIES).map((category) => category.id);

  await prisma.forumThread.deleteMany({ where: { categoryId: { in: categoryIds } } });
  await prisma.forumSession.deleteMany({ where: { memberId: { in: [MEMBER_ID, "fb-author"] } } });
  await prisma.forumMember.deleteMany({ where: { id: { in: [MEMBER_ID, "fb-author"] } } });
  await prisma.forumCategory.deleteMany({ where: { id: { in: categoryIds } } });
}

async function memberContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL: BASE_URL });
  const session = await plantForumMemberSession(prisma, { memberId: MEMBER_ID, sessionId: "fb-session", displayName: "Lectora FB" });

  await context.addCookies([session.cookie]);

  return context;
}

test("F4: a category without questions, one with nothing unanswered and one with nothing resolved each say so, with the way to ask", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();
  const list = page.getByRole("list", { name: "Preguntas" });

  for (const [category, state, title] of [
    [CATEGORIES.empty, "", "Aquí todavía no hay preguntas."],
    [CATEGORIES.empty, "&estado=populares", "Aquí todavía no hay preguntas."],
    [CATEGORIES.solved, "&estado=sin-responder", "No queda ninguna sin responder."],
    [CATEGORIES.open, "&estado=resueltos", "Todavía no hay preguntas resueltas."],
  ] as const) {
    const path = `/foro?categoria=${category.slug}${state}`;

    await page.goto(path);
    await expect(page.getByRole("heading", { level: 2, name: title }), path).toBeVisible();
    await expect(list, path).toHaveCount(0);
    await expect(page.locator('[data-slot="list-empty"]').getByRole("link", { name: "Preguntar" }), path).toHaveAttribute("href", `/foro/c/${category.slug}/nuevo`);
  }

  // The tabs lead to what there is, and a hidden question is nowhere.
  await page.getByRole("navigation", { name: "Mostrar" }).getByRole("link", { name: "Sin responder" }).click();
  await expect(page).toHaveURL(`/foro?categoria=${CATEGORIES.open.slug}&estado=sin-responder`);
  await expect(list.getByRole("link")).toHaveText(["Hilo abierto FB"]);

  // An address of the old «Abiertos» tab still opens the list.
  await page.goto(`/foro?categoria=${CATEGORIES.solved.slug}&estado=abiertos`);
  await expect(list.getByRole("link")).toHaveText(["Hilo resuelto FB"]);

  await context.close();
});

test("F4: the list shows 8 questions a page, the next page holds the rest, and a page past the end shows the last one", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();
  const base = `/foro?categoria=${CATEGORIES.long.slug}`;
  const rows = page.getByRole("list", { name: "Preguntas" }).getByRole("link", { name: /^Larga \d\d/ });

  await page.goto(base);
  await expect(rows).toHaveCount(PAGE_SIZE);
  await expect(rows.filter({ hasText: "Larga 01" })).toBeVisible();
  await expect(rows.filter({ hasText: "Larga 09" })).toHaveCount(0);
  await expect(page.getByText("Página 1 de 2")).toBeVisible();
  await expect(page.getByRole("link", { name: "Anterior" })).toHaveCount(0);

  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(page).toHaveURL(`${base}&pagina=2`);
  await expect(rows).toHaveCount(LONG_THREADS - PAGE_SIZE);
  await expect(rows.filter({ hasText: "Larga 09" })).toBeVisible();
  await expect(page.getByText("Página 2 de 2")).toBeVisible();
  await expect(page.getByRole("link", { name: "Siguiente" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Anterior" })).toHaveAttribute("href", base);

  // Past the end, zero, negative or not a number: the last page, or the first, never an error.
  await page.goto(`${base}&pagina=99`);
  await expect(page.getByText("Página 2 de 2")).toBeVisible();
  await expect(rows).toHaveCount(LONG_THREADS - PAGE_SIZE);
  for (const odd of ["0", "-3", "abc"]) {
    await page.goto(`${base}&pagina=${odd}`);
    await expect(page.getByText("Página 1 de 2"), odd).toBeVisible();
  }

  await context.close();
});

test("F4: a search finds titles and visible replies, keeps the category and the tab, and an empty one says how to go on", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();
  const field = page.getByRole("searchbox", { name: "Buscar en el foro" });

  // «/» leads to the field (pressed until the page is hydrated); Enter searches inside the category, from the first page.
  await page.goto(`/foro?categoria=${CATEGORIES.long.slug}&pagina=2`);
  await expect(async () => {
    await page.keyboard.press("/");
    await expect(field).toBeFocused({ timeout: 500 });
  }).toPass();
  await expect(field).toHaveValue("");
  await field.fill("larga 0");
  await field.press("Enter");
  await expect(page).toHaveURL(`/foro?categoria=${CATEGORIES.long.slug}&q=larga+0`);
  await expect(page.getByText("9 preguntas para «larga 0»")).toBeVisible();
  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(page.getByRole("list", { name: "Preguntas" }).getByRole("link")).toHaveText(["Larga 09"]);

  await page.getByRole("link", { name: "Quitar búsqueda" }).click();
  await expect(page).toHaveURL(`/foro?categoria=${CATEGORIES.long.slug}`);
  await expect(field).toHaveValue("");

  // A match in a reply.
  await page.goto(`/foro?categoria=${CATEGORIES.solved.slug}&estado=resueltos&q=la+respuesta`);
  await expect(page.getByRole("link", { name: "Hilo resuelto FB" })).toBeVisible();

  // A hidden question is not found, not even as a count; what was searched can be asked, and starts the title.
  await page.goto(`/foro?categoria=${CATEGORIES.open.slug}&q=oculto+fb`);
  await expect(page.getByText("0 preguntas para «oculto fb»")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nadie lo ha preguntado todavía." })).toBeVisible();
  await page.getByRole("link", { name: "Buscar en todo el foro" }).click();
  await expect(page).toHaveURL("/foro?q=oculto+fb");
  await expect(page.getByText("0 preguntas para «oculto fb»")).toBeVisible();
  await page.goto(`/foro?categoria=${CATEGORIES.open.slug}&q=hilo+abierto+de+todos`);
  await page.getByRole("link", { name: "Preguntar esto" }).click();
  await expect(page).toHaveURL(`/foro/c/${CATEGORIES.open.slug}/nuevo?titulo=hilo+abierto+de+todos`);
  await expect(page.getByLabel("Título")).toHaveValue("hilo abierto de todos");
  // The questions that look like it, before asking again; the hidden one is not among them.
  const alike = page.getByText("Ya preguntaron algo parecido").locator("..");
  await expect(alike.getByRole("link", { name: /Hilo abierto FB/ })).toBeVisible();
  await page.getByLabel("Título").fill("Hilo oculto");
  await expect(page.getByRole("link", { name: /Hilo oculto FB/ })).toHaveCount(0);

  await context.close();
});

test("F4 / F5: an unknown category, an unknown or hidden thread and any other address under /foro are a 404 inside the forum", async ({ browser }) => {
  const context = await memberContext(browser);
  const page = await context.newPage();

  for (const path of ["/foro?categoria=no-existe", "/foro/c/no-existe", "/foro/c/no-existe/nuevo", "/foro/hilo/no-existe", `/foro/hilo/${HIDDEN_THREAD}`, "/foro/otra-cosa", "/foro/hilo"]) {
    const response = await page.goto(path);

    expect(response?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "No encontramos esta página." }), path).toBeVisible();
    await expect(page.getByText("Puede que la hayan quitado o que el enlace esté incompleto."), path).toBeVisible();
    await expect(page.getByRole("link", { name: "Volver al foro" }), path).toHaveAttribute("href", "/foro");
    // Inside the forum's layout, and the hidden thread leaks nothing of itself.
    await expect(page.getByRole("link", { name: "ASO Computación Foro, inicio" }), path).toBeVisible();
    await expect(page.getByText("Hilo oculto FB"), path).toHaveCount(0);
  }

  // The category URL of the old forum keeps filters when the category exists.
  await page.goto(`/foro/c/${CATEGORIES.solved.slug}?estado=resueltos`);
  await expect(page).toHaveURL(new RegExp(`/foro\\?categoria=${CATEGORIES.solved.slug}&estado=resueltos$`));

  await context.close();
});
