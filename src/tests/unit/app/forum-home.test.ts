import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock, notFoundMock } = vi.hoisted(() => ({
  cookiesMock: vi.fn(),
  notFoundMock: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/headers", () => ({ cookies: cookiesMock, headers: vi.fn(async () => new Headers()) }));
vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
  redirect: vi.fn(() => {
    throw new Error("REDIRECT");
  }),
  usePathname: () => "/foro",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../../../app/_components/brand-mark", () => ({ BrandIsotype: () => null, BrandLogo: () => null }));

import ForumLayout from "../../../../app/foro/layout";
import ForumHomePage from "../../../../app/foro/page";
import { FORUM_LANDING_ERROR_MESSAGES, FORUM_LANDING_ERRORS } from "@/interface/forum/forum-login-errors";
import { FORUM_THREADS_PAGE_SIZE } from "@/application/forum/forum-threads.use-cases";
import { makeForumCategory, makeForumMember, makeForumReply, makeForumThread } from "@/tests/fakes/in-memory-forum";
import { cookieJar, forumMemberJar, stubForumSecrets } from "@/tests/support/forum-page";
import { signInAs } from "@/tests/support/test-auth";
import { addTestEvent } from "@/tests/support/test-event-registration";
import { testForum } from "@/tests/support/test-forum";
import { AUTH_COOKIE_NAME } from "@/infrastructure/auth/session-jwt";

type HomeQuery = { error?: string; next?: string | string[]; estado?: string; categoria?: string; pagina?: string; q?: string | string[] };

const renderQuery = async (query: HomeQuery) => renderToStaticMarkup(await ForumHomePage({ searchParams: Promise.resolve(query) }));
const textOf = (html: string, glue = "") => html.replace(/<[^>]+>/g, glue).replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const renderHome = (error?: string, next?: string | string[]) => renderQuery({ error, next });
const renderLayout = async () => renderToStaticMarkup(await ForumLayout({ children: createElement("p", null, "contenido") }));

beforeEach(() => {
  vi.clearAllMocks();
  stubForumSecrets();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  cookiesMock.mockResolvedValue(cookieJar({}));
});

describe("/foro with a suspended account (D1)", () => {
  async function suspendedJar() {
    const { jar, memberId } = await forumMemberJar({ displayName: "Daniela P." });
    testForum.members.members.set(memberId, { ...testForum.members.members.get(memberId)!, status: "SUSPENDED", suspendedAt: new Date() });
    cookiesMock.mockResolvedValue(jar);

    return memberId;
  }

  it("shows the suspension notice instead of the sign-in, and nothing of the forum", async () => {
    testForum.store.categories.set("c1", makeForumCategory({ id: "c1", name: "Programación" }));
    testForum.store.threads.set("t1", makeForumThread({ id: "t1", categoryId: "c1", title: "Hilo secreto de prueba" }));
    await suspendedJar();

    const html = await renderHome();
    const text = textOf(html);

    expect(text).toContain("Su cuenta del foro está suspendida");
    expect(text).toContain("escriba a la directiva de ASO");
    expect(html).not.toContain("armar equipo");
    expect(html).not.toContain("Programación");
    expect(html).not.toContain("Hilo secreto de prueba");
    expect(html).not.toContain("Daniela");
    expect(html).not.toContain('role="alert"');
  });

  it("still lets them try another account, and carries the page they came for", async () => {
    await suspendedJar();

    const html = await renderHome(undefined, "/foro/hilo/abc");

    expect(textOf(html)).toContain("Entrar con otra cuenta de Google");
    expect(html).toContain('href="/foro/auth/google/start?next=%2Fforo%2Fhilo%2Fabc"');
  });

  it("is told only to the holder of that member's cookie: a visitor, an admin and an active member see what they always saw", async () => {
    const memberId = await suspendedJar();

    cookiesMock.mockResolvedValue(cookieJar({}));
    expect(textOf(await renderHome())).not.toContain("suspendida");
    expect(textOf(await renderHome(), " ")).toContain("Preguntar, proponer, armar equipo");

    cookiesMock.mockResolvedValue(cookieJar({ [AUTH_COOKIE_NAME]: await signInAs("ADMIN") }));
    expect(textOf(await renderHome())).not.toContain("suspendida");

    testForum.store.categories.set("c1", makeForumCategory({ id: "c1", name: "Programación" }));
    testForum.members.members.set(memberId, { ...testForum.members.members.get(memberId)!, status: "ACTIVE", suspendedAt: null });
    const { jar } = await forumMemberJar({ id: "other", email: "other@unl.edu.ec", googleSub: "sub-other" });
    cookiesMock.mockResolvedValue(jar);
    const html = await renderHome();

    expect(html).not.toContain("suspendida");
    expect(html).toContain("Programación");
  });

  it("keeps the identity chip out of the top bar, like for any visitor, and has no bottom bar", async () => {
    await suspendedJar();

    const html = await renderLayout();

    expect(html).not.toContain("Daniela");
    expect(html).not.toContain("forum-tab-bar");
  });
});

describe("/foro as a visitor", () => {
  it("offers the Google sign-in and none of the forum", async () => {
    testForum.store.categories.set("c1", makeForumCategory({ id: "c1", name: "Programación" }));

    const html = await renderHome();

    expect(html).toContain("Entrar con Google");
    expect(html).toContain('href="/foro/auth/google/start"');
    expect(html).toContain("@unl.edu.ec");
    expect(html).not.toContain("Programación");
    expect(html).not.toContain('role="alert"');
  });

  it("draws the official Google button from the shared style, with the landing's arrow, and the title in masked lines (S13)", async () => {
    const html = await renderHome();
    const button = html.match(/<a [^>]*href="\/foro\/auth\/google\/start"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";
    const title = html.match(/<h1[^>]*id="gate-title"[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? "";

    expect(button).toContain('class="google-button');
    expect(button.match(/<a [^>]*>/)?.[0]).not.toMatch(/#[0-9a-f]{3,6}|bg-white|border-white|rgb\(/i);
    expect(button).toMatch(/<span aria-hidden="true"[^>]*>→<\/span>/);
    expect(title).toMatch(/class="[^"]*\bfont-display\b[^"]*\buppercase\b/);
    expect(title.match(/class="forum-mask/g)).toHaveLength(3);
    expect(textOf(title, " ").replace(/\s+/g, " ")).toBe("Preguntar, proponer, armar equipo");
  });

  it("opens with the meta strip: where it is, who may enter and an ink tab (S13)", async () => {
    const strip = (await renderHome()).match(/<div data-slot="meta-strip"[^>]*>[\s\S]*?<\/div>/)?.[0] ?? "";

    expect(textOf(strip, " ")).toBe("El foro de Computación Solo cuentas @unl.edu.ec Entre estudiantes");
    expect(strip).toMatch(/<p class="[^"]*\bbg-action\b[^"]*">Entre estudiantes<\/p>/);
  });

  it("gives three reasons to enter as an index 01–03 under an ink rule, in the order Preguntar, Proponer, Armar equipo (S13)", async () => {
    const html = await renderHome();
    const index = html.match(/<ol [^>]*>[\s\S]*?<\/ol>/)?.[0] ?? "";
    const reasons = [...index.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((match) => match[1] ?? "");

    expect(index).toMatch(/<ol class="[^"]*\bborder-t-2\b[^"]*\bborder-foreground\b/);
    expect(reasons.map((reason) => textOf(reason, " "))).toEqual(["01 Preguntar Dudas de materias", "02 Proponer Talleres y charlas", "03 Armar equipo Para el próximo evento"]);
    for (const reason of reasons) expect(reason).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<h2/g)).toHaveLength(3);
    expect(html).toContain("data-bleed");
  });

  it("has one sign-in action, and the note says only @unl.edu.ec works and the first entry creates the account", async () => {
    const html = await renderHome();

    expect(html.match(/href="\/foro\/auth\/google\/start/g)).toHaveLength(1);
    expect(textOf(html)).toContain("Solo con su correo @unl.edu.ec. La primera vez se crea su cuenta.");
  });

  it("links the public site's privacy policy next to the sign-in", async () => {
    expect(await renderHome()).toMatch(/<a [^>]*href="https:\/\/aso-computacion-landing\.pages\.dev\/privacidad\/"[^>]*>Política de privacidad<\/a>/);
  });

  it("shows no sample threads and no git branch, and says little: the artboard's 47 words, index numbers and arrow included, plus the privacy link", async () => {
    const html = await renderHome();
    const text = textOf(html, " ");

    for (const gone of ["Estructuras de Datos", "Postgres", "hackathon", "hace 2 h", "respuestas", "Hilos de ejemplo", "git branch", "HEAD"]) {
      expect(html, gone).not.toContain(gone);
    }
    expect(html).not.toContain("inert");
    expect(html).not.toContain('class="branch"');
    expect(text.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(50);
  });

  it("passes the path the visitor came for to the sign-in as next", async () => {
    const html = await renderHome(undefined, "/foro/hilo/abc?x=1");

    expect(html).toContain('href="/foro/auth/google/start?next=%2Fforo%2Fhilo%2Fabc%3Fx%3D1"');
  });

  it.each([
    ["an external URL", "https://evil.example/foro"],
    ["a protocol-relative URL", "//evil.example"],
    ["the admin area", "/admin"],
    ["an auth path", "/foro/auth/google/callback"],
    ["a repeated parameter", ["/foro/hilo/a", "/foro/hilo/b"]],
  ])("does not forward %s: the sign-in link stays plain", async (_label, next) => {
    const html = await renderHome(undefined, next);

    expect(html).toContain('href="/foro/auth/google/start"');
    expect(html).not.toContain("next=");
  });

  it.each(FORUM_LANDING_ERRORS)("explains a failed sign-in (%s) as an alert and offers to try again", async (code) => {
    const html = await renderHome(code);

    expect(html).toContain('role="alert"');
    expect(html.replace(/&#x27;/g, "'")).toContain(FORUM_LANDING_ERROR_MESSAGES[code]);
    expect(html).toContain("Entrar de nuevo con Google");
  });

  it("tells a suspended account refused at the Google sign-in so, apart from the other refusals (D1)", async () => {
    const suspended = textOf(await renderHome("suspended"));

    expect(suspended).toContain("Su cuenta del foro está suspendida");
    expect(suspended).toContain("escriba a la directiva de ASO");
    expect(textOf(await renderHome("denied"))).not.toContain("suspendid");
    expect(textOf(await renderHome("verification"))).not.toContain("directiva");
  });

  it("ignores an unknown error code instead of echoing it", async () => {
    const html = await renderHome("<script>alert(1)</script>");

    expect(html).not.toContain("script");
    expect(html).toContain("Entrar con Google");
  });

  it("treats an admin session as a visitor: it is not a forum member", async () => {
    cookiesMock.mockResolvedValue(cookieJar({ [AUTH_COOKIE_NAME]: await signInAs("ADMIN") }));

    expect(await renderHome()).toContain("Entrar con Google");
  });
});

const NOW = new Date();
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

function seedForum() {
  testForum.store.categories.set("c1", makeForumCategory({ id: "c1", slug: "general", name: "General", sortOrder: 1 }));
  testForum.store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2 }));
  testForum.store.categories.set("c3", makeForumCategory({ id: "c3", slug: "propuestas", name: "Propuestas", sortOrder: 3 }));
  testForum.members.members.set("m2", makeForumMember({ id: "m2", email: "kevin@unl.edu.ec", googleSub: "sub-2", displayName: "Kevin L." }));
  testForum.store.threads.set("t-wsl", makeForumThread({ id: "t-wsl", categoryId: "c2", authorId: "m2", title: "¿Cómo configuro WSL2?", lastActivityAt: minutesAgo(60) }));
  testForum.store.threads.set("t-idea", makeForumThread({ id: "t-idea", categoryId: "c1", authorId: "m2", title: "Ideas para el hackatón", lockedAt: minutesAgo(5), lastActivityAt: minutesAgo(1500) }));
  testForum.store.threads.set("t-fault", makeForumThread({ id: "t-fault", categoryId: "c2", authorId: "m2", title: "Segfault al liberar la lista", bestReplyId: "r1", lastActivityAt: minutesAgo(12) }));
  testForum.store.threads.set("t-hidden", makeForumThread({ id: "t-hidden", categoryId: "c1", authorId: "m2", title: "Hilo oculto por la moderación", hiddenAt: minutesAgo(3) }));
}

describe("/foro as a member", () => {
  beforeEach(async () => {
    cookiesMock.mockResolvedValue((await forumMemberJar()).jar);
  });

  it("is the thread list of every category: open threads newest activity first, hidden ones never", async () => {
    seedForum();

    const html = await renderQuery({});

    expect(textOf(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? "")).toBe("Hilos");
    expect(html.indexOf("¿Cómo configuro WSL2?")).toBeGreaterThan(-1);
    expect(html.indexOf("¿Cómo configuro WSL2?")).toBeLessThan(html.indexOf("Ideas para el hackatón"));
    expect(html).not.toContain("Segfault al liberar la lista");
    expect(html).not.toContain("Hilo oculto por la moderación");
    expect(html).toContain('href="/foro/hilo/t-wsl"');
    expect(html).toContain("Kevin L.");
    expect(html).toContain("hace 1 h");
    expect(html).not.toContain("Entrar con Google");
  });

  it("tags each thread with its category in ink, never a colour of its own, and gives its state as a shape with a hidden word (S12)", async () => {
    seedForum();

    const html = await renderQuery({});

    expect(html).toMatch(/<span data-slot="category-tag"[^>]*>Materias<\/span>/);
    expect(html).not.toContain("data-hue");
    expect(html).not.toContain('class="chip"');
    expect(html).toContain('<span class="sr-only">Abierto</span>');
    // A thread the moderation closed says so in words on its row.
    expect(textOf(html.match(/<a [^>]*href="\/foro\/hilo\/t-idea"[\s\S]*?<\/a>/)?.[0] ?? "", " ")).toMatch(/Ideas para el hackatón .*Cerrado/);
    // A category's own list leaves the tag out: every row is of that category.
    expect(await renderQuery({ categoria: "materias" })).not.toContain('data-slot="category-tag"');
  });

  it("counts both tabs for the whole forum and switches to the solved threads", async () => {
    seedForum();

    const open = await renderQuery({});
    const solved = await renderQuery({ estado: "resueltos" });

    expect(open).toMatch(/Abiertos<span[^>]*>2<\/span>/);
    expect(open).toMatch(/Resueltos<span[^>]*>1<\/span>/);
    expect(open).toMatch(/aria-current="page"[^>]*href="\/foro"/);
    expect(open).toContain('href="/foro?estado=resueltos"');
    expect(solved).toContain("Segfault al liberar la lista");
    expect(solved).toContain('<span class="sr-only">Resuelto</span>');
    expect(solved).not.toContain("¿Cómo configuro WSL2?");
    expect(solved).toMatch(/aria-current="page"[^>]*href="\/foro\?estado=resueltos"/);
  });

  it("filters by category with chips that keep the tab, counting only that category", async () => {
    seedForum();

    const html = await renderQuery({ categoria: "materias", estado: "resueltos" });

    expect(html).toContain('aria-label="Categoría"');
    expect(html).toContain('href="/foro?estado=resueltos"');
    expect(html).toContain('href="/foro?categoria=propuestas&amp;estado=resueltos"');
    expect(html).toMatch(/aria-current="page"[^>]*href="\/foro\?categoria=materias&amp;estado=resueltos"/);
    expect(html).toContain("Segfault al liberar la lista");
    expect(html).toMatch(/Abiertos<span[^>]*>1<\/span>/);
    expect(await renderQuery({ categoria: "materias" })).not.toContain("Ideas para el hackatón");
  });

  it("shows the description of the chosen category under the chips, and none for the whole forum", async () => {
    seedForum();
    testForum.store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2, description: "Dudas de las materias" }));

    const one = await renderQuery({ categoria: "materias" });
    const all = await renderQuery({});

    expect(one).toMatch(/<p[^>]*>Dudas de las materias<\/p>/);
    expect(one).toContain('data-slot="category-description"');
    // The line sits between the header and the list, after the rail that carries the same words.
    expect(one.indexOf('data-slot="category-description"')).toBeLessThan(one.indexOf('href="/foro/hilo/'));
    // The whole forum has no line of its own; the rail still says what each category is for.
    expect(all).not.toContain('data-slot="category-description"');
  });

  it("shows no description line for a category that has none", async () => {
    seedForum();

    const html = await renderQuery({ categoria: "materias" });

    expect(html).not.toMatch(/data-slot="category-description"/);
  });

  it("is a 404 for a category that does not exist", async () => {
    seedForum();

    await expect(renderQuery({ categoria: "no-existe" })).rejects.toThrow("NOT_FOUND");
  });

  it("offers Nuevo hilo as a choice of category, or «Nuevo hilo en <categoría>» straight to the category it is filtered to", async () => {
    seedForum();

    const all = await renderQuery({});
    const one = await renderQuery({ categoria: "propuestas" });

    for (const slug of ["general", "materias", "propuestas"]) expect(all).toContain(`href="/foro/c/${slug}/nuevo"`);
    expect(all).toContain('aria-haspopup="true"');
    expect(one).toMatch(/<a [^>]*href="\/foro\/c\/propuestas\/nuevo"[^>]*>[\s\S]*?Nuevo hilo<span[^>]*> en Propuestas<\/span><\/span><\/a>/);
    expect(one).not.toContain('href="/foro/c/materias/nuevo"');
  });

  it("leaves «Nuevo hilo» and the search to the bottom bar on a phone: the list's own are for wider screens", async () => {
    seedForum();

    const end = (html: string) => html.match(/<div data-slot="list-end"[\s\S]*?<\/section>/)?.[0] ?? "";

    for (const query of [{}, { q: "nada de nada" }, { categoria: "propuestas" }]) {
      const html = await renderQuery(query);

      expect(html).toContain('<div data-slot="new-thread" class="forum-wide-only">');
      expect(html).toMatch(/<form role="search"[^>]* class="[^"]*\bforum-wide-only\b/);
    }

    for (const query of [{}, { q: "nada de nada" }]) expect(end(await renderQuery(query))).toMatch(/<div class="forum-wide-only"><div class="relative"><button/);
  });

  it("says an empty tab with a big «0», the real reason and one way out: the other tab, counted (S12, artboard 05)", async () => {
    seedForum();

    const open = await renderQuery({ categoria: "materias", estado: "resueltos" });
    const block = (html: string) => html.match(/<div data-slot="list-empty"[\s\S]*?<\/section>/)?.[0] ?? "";

    // Materias has one open thread and one solved: empty only when the solved one is gone.
    testForum.store.threads.delete("t-wsl");
    const solvedOnly = await renderQuery({ categoria: "materias" });
    const empty = block(solvedOnly);

    expect(empty).toMatch(/<p aria-hidden="true" class="[^"]*\bfont-mono\b[^"]*">0<\/p>/);
    expect(empty).toMatch(/<h2[^>]*>No hay hilos abiertos en Materias\.<\/h2>/);
    expect(textOf(empty)).toContain("Todos los hilos ya están resueltos.");
    expect(empty.match(/<a /g)).toHaveLength(1);
    expect(empty).toMatch(/<a [^>]*href="\/foro\?categoria=materias&amp;estado=resueltos"[^>]*>Ver 1 resuelto/);
    // «Nuevo hilo en Materias» only at the top, and the tabs stay.
    expect(solvedOnly.match(/\/nuevo"/g)).toHaveLength(1);
    expect(textOf(solvedOnly)).toContain("Nuevo hilo en Materias");
    expect(solvedOnly).toContain("Estado de los hilos");
    expect(solvedOnly).not.toContain('href="/foro/hilo/');
    expect(solvedOnly).not.toContain("¿No encuentra su duda?");
    expect(open).toContain('href="/foro/hilo/t-fault"');
  });

  it("offers the open threads from an empty Resueltos, in the plural when there are several", async () => {
    seedForum();
    testForum.store.threads.delete("t-fault");

    const empty = (await renderQuery({ estado: "resueltos" })).match(/<div data-slot="list-empty"[\s\S]*?<\/section>/)?.[0] ?? "";

    expect(empty).toMatch(/<h2[^>]*>No hay hilos resueltos\.<\/h2>/);
    expect(textOf(empty)).toContain("Un hilo queda resuelto cuando se marca su mejor respuesta.");
    expect(empty).toMatch(/<a [^>]*href="\/foro"[^>]*>Ver 2 abiertos/);
    expect(empty.match(/<a /g)).toHaveLength(1);
  });

  it("leaves an empty category with no way out but the «Nuevo hilo en <categoría>» at the top", async () => {
    seedForum();

    const html = await renderQuery({ categoria: "propuestas" });
    const empty = html.match(/<div data-slot="list-empty"[\s\S]*?<\/section>/)?.[0] ?? "";

    expect(empty).toMatch(/<h2[^>]*>Todavía no hay hilos en Propuestas\.<\/h2>/);
    expect(textOf(empty)).toContain("Sea la primera persona en abrir uno.");
    expect(empty).not.toContain("<a ");
    expect(html.match(/href="\/foro\/c\/propuestas\/nuevo"/g)).toHaveLength(1);
  });

  it("folds the index on a phone into one «Categoría · <current> · N hilos» row that opens the same index (artboard 03)", async () => {
    seedForum();

    const all = await renderQuery({});
    const one = await renderQuery({ categoria: "materias" });
    const fold = (html: string) => html.match(/<details[^>]*>[\s\S]*?<\/details>/)?.[0] ?? "";
    const summary = (html: string) => textOf(fold(html).match(/<summary[\s\S]*?<\/summary>/)?.[0] ?? "", " ");

    expect(fold(all)).toMatch(/<details class="[^"]*\bforum-phone-only\b/);
    expect(summary(all)).toBe("Categoría Todas · 3 hilos");
    expect(summary(one)).toBe("Categoría Materias · 2 hilos");
    expect(fold(all)).toContain('<nav aria-label="Categoría"');
    // Wider screens get the index open, without the fold.
    expect(all).toContain('<div class="forum-wide-only"><nav aria-label="Categoría"');
  });

  it("says so when the forum has no threads yet, and still offers the first one", async () => {
    testForum.store.categories.set("c1", makeForumCategory({ id: "c1", slug: "general", name: "General" }));

    const html = await renderQuery({});

    expect(html).toContain("Todavía no hay hilos.");
    expect(html).toContain('href="/foro/c/general/nuevo"');
    expect(html).not.toContain("¿No encuentra su duda?");
  });

  it("says there are no categories yet instead of offering a thread nobody can place", async () => {
    const html = await renderQuery({});

    expect(html).toContain("Todavía no hay categorías.");
    expect(html).not.toContain("Nuevo hilo");
    expect(html).not.toContain("<ul");
    expect(html).not.toContain('aria-label="Categoría"');
  });

  it("paginates and keeps the tab and the category in the links", async () => {
    seedForum();
    for (let index = 0; index < FORUM_THREADS_PAGE_SIZE + 2; index += 1) {
      testForum.store.threads.set(`bulk-${index}`, makeForumThread({ id: `bulk-${index}`, categoryId: "c3", title: `Propuesta ${index}`, lastActivityAt: minutesAgo(index) }));
    }

    const first = await renderQuery({ categoria: "propuestas" });
    const last = await renderQuery({ categoria: "propuestas", pagina: "99" });

    expect(first).toContain("Página 1 de 2");
    expect(first).toContain('href="/foro?categoria=propuestas&amp;pagina=2"');
    expect(last).toContain("Página 2 de 2");
    expect(last).toContain('href="/foro?categoria=propuestas"');
  });

  it("does not offer registrations as a block of the home: no aside, no event links, whatever is open", async () => {
    seedForum();
    await addTestEvent({ title: "Taller de Docker", registrationMode: "unl", registrationCapacity: 60, date: "2099-11-28" });

    const html = await renderQuery({});

    expect(html).not.toContain("Inscripciones abiertas");
    expect(html).not.toContain('href="/inscripciones/');
    expect(html).not.toContain("Taller de Docker");
    expect(html).not.toContain("open-registrations-title");
    expect(html.match(/<aside/g)).toHaveLength(1);
  });

  it("D8: the forum is only the forum: no Inscripciones link, no Eventos group, in the rail or on phones, whatever is open", async () => {
    seedForum();
    await addTestEvent({ title: "Taller de Docker", registrationMode: "unl", date: "2099-11-28" });
    await addTestEvent({ title: "Charla abierta al público", registrationMode: "open" });

    const html = await renderQuery({});

    expect(html).not.toContain("Inscripciones");
    expect(html).not.toContain("Eventos");
    expect(html).not.toContain('href="/foro/eventos"');
    expect(html).not.toContain('href="/inscripciones');
    expect(html).toContain("Cómo funciona el foro");
  });

  it("opens with the meta strip, the wide title and the tabs, then the index of categories beside the list and the guide after it (S12)", async () => {
    seedForum();
    testForum.store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2, description: "Dudas de las materias" }));

    const html = await renderQuery({});
    const strip = html.match(/<div data-slot="meta-strip"[^>]*>[\s\S]*?<\/div>/)?.[0] ?? "";

    expect(html).toContain("data-wide");
    expect(textOf(strip, " ")).toBe("El foro de Computación Solo cuentas @unl.edu.ec 3 hilos · 3 categorías");
    expect(strip).toMatch(/<p class="[^"]*\bbg-action\b[^"]*">/);
    expect(html).toMatch(/<h1 [^>]*class="[^"]*\bfont-display\b[^"]*\buppercase\b[^"]*"[^>]*>[\s\S]*?Hilos[\s\S]*?<\/h1>/);
    expect(textOf(html)).toContain("El foro de estudiantes de ASO Computación. Pregunte, proponga, arme equipo.");
    expect(html.indexOf('aria-label="Estado de los hilos"')).toBeLessThan(html.indexOf('aria-label="Categoría"'));
    expect(html.indexOf("Categorías</h2>")).toBeLessThan(html.indexOf('href="/foro/hilo/'));
    expect(html.indexOf('href="/foro/hilo/')).toBeLessThan(html.indexOf("Cómo funciona el foro"));
  });

  it("names a category's place in the strip and takes its name as the title and its description as the lede", async () => {
    seedForum();
    testForum.store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2, description: "Dudas de las materias" }));

    const html = await renderQuery({ categoria: "materias" });

    expect(textOf(html.match(/<div data-slot="meta-strip"[^>]*>[\s\S]*?<\/div>/)?.[0] ?? "", " ")).toMatch(/^Foro · Materias /);
    expect(textOf(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? "")).toBe("Materias");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("lists the categories as a numbered index under an ink rule, each with what it is for and its count, the current one marked (S12)", async () => {
    seedForum();
    testForum.store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2, description: "Dudas de las materias" }));

    const html = await renderQuery({ categoria: "materias" });
    const index = html.match(/<nav aria-label="Categoría"[\s\S]*?<\/nav>/)?.[0] ?? "";
    const items = [...index.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map((match) => textOf(match[1] ?? "", " "));

    expect(index).toMatch(/<ol class="[^"]*\bborder-t-2\b[^"]*\bborder-foreground\b/);
    expect(items).toEqual(["00 Todas 3 hilos", "01 General 1 hilo", "Materias 2 hilos Dudas de las materias", "03 Propuestas 0 hilos"]);
    expect(index).toMatch(/<a [^>]*aria-current="page"[^>]*href="\/foro\?categoria=materias"|<a [^>]*href="\/foro\?categoria=materias"[^>]*aria-current="page"/);
    expect(index.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("explains how the forum works with what it really does: ask, mark the best answer, report", async () => {
    seedForum();

    const guide = (await renderQuery({})).match(/<aside[^>]*aria-labelledby="how-it-works-title"[^>]*>[\s\S]*?<\/aside>/)?.[0] ?? "";

    expect(guide).toContain("Cómo funciona el foro");
    expect(guide).toContain("Pregunte");
    expect(guide).toContain("Marque la mejor respuesta");
    expect(guide).toContain("Reporte lo que incumpla las reglas");
    expect(guide.match(/<li/g)).toHaveLength(3);
  });

  it("has one pair of tabs, Abiertos and Resueltos, as square cells with their counts", async () => {
    seedForum();

    const html = await renderQuery({});
    const tabs = html.match(/<nav aria-label="Estado de los hilos"[\s\S]*?<\/nav>/)?.[0] ?? "";

    expect(html.match(/aria-label="Estado de los hilos"/g)).toHaveLength(1);
    expect(tabs).toMatch(/class="[^"]*\bborder-2\b[^"]*\bborder-foreground\b/);
    expect(textOf(tabs, " ")).toBe("Abiertos 2 Resueltos 1");
    expect(tabs).not.toContain("<svg");
  });

  it("ends a list that has threads with a prompt to start one, after its last row, and not on an empty list", async () => {
    seedForum();

    const html = await renderQuery({});
    const prompt = html.match(/<div data-slot="list-end"[^>]*>[\s\S]*?¿No encuentra su duda\?[\s\S]*?Nuevo hilo/)?.[0] ?? "";

    expect(prompt).toContain("Abra un hilo");
    expect(html.indexOf("</ul>")).toBeLessThan(html.indexOf('data-slot="list-end"'));
    expect(html.lastIndexOf('href="/foro/hilo/')).toBeLessThan(html.indexOf("¿No encuentra su duda?"));
    expect(await renderQuery({ categoria: "propuestas" })).not.toContain("¿No encuentra su duda?");
  });

  it("sets the threads as ruled rows under an ink rule, with a head over the columns, and says each column in words (S12)", async () => {
    seedForum();

    const html = await renderQuery({});
    const head = html.match(/<div aria-hidden="true" class="thread-cols[^"]*">[\s\S]*?<\/div>/)?.[0] ?? "";
    const row = html.match(/<a [^>]*href="\/foro\/hilo\/t-wsl"[^>]*>/)?.[0] ?? "";

    expect(head).toMatch(/class="thread-cols[^"]*\bborder-t-2\b[^"]*\bborder-t-foreground\b/);
    for (const column of ["Hilo", "Autor", "Actividad", "Resp."]) expect(head).toContain(`>${column}<`);
    expect(row).toMatch(/class="[^"]*\bthread-cols\b[^"]*\bborder-b\b[^"]*\bborder-border\b/);
    expect(html).not.toContain("thread-graph");
    // Phones read the author and the activity in one line under the title; wider lists give each its own column.
    expect(html).toContain("Kevin L.");
    expect(textOf(html, " ")).toContain("Kevin L. · actividad hace 1 h");
  });

  it("falls back to the sign-in when the session was revoked", async () => {
    cookiesMock.mockResolvedValue((await forumMemberJar()).jar);
    expect(await renderHome()).not.toContain("Entrar con Google");
    for (const record of testForum.sessions.sessions.values()) record.revokedAt = new Date();

    expect(await renderHome()).toContain("Entrar con Google");
  });
});

describe("/foro with a search", () => {
  const search = (html: string) => html.match(/<form [^>]*role="search"[\s\S]*?<\/form>/)?.[0] ?? "";
  const listHeading = (html: string) => textOf(html.match(/<h2 id="lista-titulo"[\s\S]*?<\/h2>/)?.[0] ?? "").replace(/&quot;/g, '"');
  const empty = (html: string) => html.match(/<div data-slot="list-empty"[\s\S]*?<\/section>/)?.[0] ?? "";

  beforeEach(async () => {
    cookiesMock.mockResolvedValue((await forumMemberJar()).jar);
    seedForum();
    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t-fault", authorId: "m2", body: "Con WSL2 se ve en valgrind" }));
  });

  it("has a labelled search field that is a plain GET form carrying the category and the tab, but not the page", async () => {
    const form = search(await renderQuery({ categoria: "materias", estado: "resueltos", pagina: "2", q: "wsl2" }));
    const field = form.match(/<input [^>]*type="search"[^>]*>/)?.[0] ?? "";

    expect(form).toMatch(/<form [^>]*method="get"[^>]*action="\/foro"|<form [^>]*action="\/foro"[^>]*method="get"/);
    expect(form).toMatch(/type="hidden" name="categoria" value="materias"/);
    expect(form).toMatch(/type="hidden" name="estado" value="resueltos"/);
    expect(form).not.toContain("pagina");
    expect(field).toContain('name="q"');
    expect(field).toContain('value="wsl2"');
    expect(field).toMatch(/enterkeyhint="search"/i);
    expect(form).toContain(`<label for="${field.match(/ id="([^"]+)"/)?.[1]}"`);
    expect(search(await renderQuery({}))).not.toContain('type="hidden"');
    // An icon on a phone, the word from there up: named «Buscar» either way.
    expect(textOf(form.match(/<button[\s\S]*?<\/button>/)?.[0] ?? "")).toBe("Buscar");
  });

  it("lists what matches in a title, a body or a reply, says how many for what, and counts the tabs with the search", async () => {
    const open = await renderQuery({ q: "wsl2" });
    const solved = await renderQuery({ q: "wsl2", estado: "resueltos" });

    expect(listHeading(open)).toBe('2 hilos para "wsl2"');
    expect(open).toMatch(/Abiertos<span[^>]*>1<\/span>/);
    expect(open).toMatch(/Resueltos<span[^>]*>1<\/span>/);
    expect(open).toContain('href="/foro/hilo/t-wsl"');
    expect(open).not.toContain('href="/foro/hilo/t-idea"');
    expect(solved).toContain('href="/foro/hilo/t-fault"');
    expect(listHeading(await renderQuery({ q: "hackatón" }))).toBe('1 hilo para "hackatón"');
  });

  it("keeps the search when the tab or the category changes, and drops only it with «Quitar búsqueda»", async () => {
    const html = await renderQuery({ q: "wsl2", categoria: "materias", estado: "resueltos" });

    expect(html).toContain('href="/foro?categoria=materias&amp;q=wsl2"');
    expect(html).toContain('href="/foro?categoria=general&amp;estado=resueltos&amp;q=wsl2"');
    expect(html).toMatch(/<a [^>]*href="\/foro\?categoria=materias&amp;estado=resueltos"[^>]*>Quitar búsqueda<\/a>/);
  });

  it("keeps the search in the pagination", async () => {
    for (let index = 0; index < FORUM_THREADS_PAGE_SIZE + 2; index += 1) {
      testForum.store.threads.set(`bulk-${index}`, makeForumThread({ id: `bulk-${index}`, categoryId: "c3", title: `Propuesta ${index}` }));
    }

    expect(await renderQuery({ q: "propuesta" })).toContain('href="/foro?q=propuesta&amp;pagina=2"');
    expect(await renderQuery({ q: "propuesta", pagina: "2" })).toMatch(/<a [^>]*href="\/foro\?q=propuesta"[^>]*>[\s\S]{0,300}?Anterior/);
  });

  it("offers, when the tab has no match, the other tab, every category, clearing and a new thread", async () => {
    testForum.store.threads.delete("t-wsl");

    const html = await renderQuery({ q: "wsl2", categoria: "materias" });
    const block = empty(html);

    expect(textOf(block).replace(/&quot;/g, '"')).toContain('No hay hilos abiertos para "wsl2" en Materias.');
    expect(block).toMatch(/<a [^>]*href="\/foro\?categoria=materias&amp;estado=resueltos&amp;q=wsl2"[^>]*>Ver 1 resuelto/);
    expect(block).toMatch(/<a [^>]*href="\/foro\?q=wsl2"[^>]*>Buscar en todas las categorías/);
    expect(block).toMatch(/<a [^>]*href="\/foro\?categoria=materias"[^>]*>Quitar búsqueda/);
    expect(block).toContain("¿No encuentra su duda?");
    expect(block).toContain('href="/foro/c/materias/nuevo"');
  });

  it("leaves out the ways that lead nowhere when nothing matches in the whole forum, and never hints at hidden posts", async () => {
    testForum.store.replies.set("r-hidden", makeForumReply({ id: "r-hidden", threadId: "t-wsl", body: "moderación", hiddenAt: minutesAgo(1) }));

    const html = await renderQuery({ q: "moderación" });
    const block = empty(html);

    expect(textOf(block).replace(/&quot;/g, '"')).toContain('No hay hilos para "moderación".');
    expect(block).not.toMatch(/Ver \d/);
    expect(block).not.toContain("todas las categorías");
    expect(block).toMatch(/<a [^>]*href="\/foro"[^>]*>Quitar búsqueda/);
    expect(html).toMatch(/Abiertos<span[^>]*>0<\/span>/);
    expect(html).not.toContain("Hilo oculto");
  });

  it("ignores a search under two characters and escapes what it echoes", async () => {
    const short = await renderQuery({ q: " a " });

    expect(short).not.toContain("Quitar búsqueda");
    expect(short).toContain('href="/foro/hilo/t-idea"');
    expect(await renderQuery({ q: "<script>x" })).not.toContain("<script>x");
  });

  it("shows a visitor the sign-in and nothing of the search", async () => {
    cookiesMock.mockResolvedValue(cookieJar({}));

    const html = await renderQuery({ q: "wsl2" });

    expect(html).toContain("Entrar con Google");
    expect(html).not.toContain('role="search"');
    expect(html).not.toContain("wsl2");
  });
});

describe("the forum layout", () => {
  const header = (html: string) => html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";

  it("puts every forum page under the landing's floating pill: the brand with «Foro», the site links and the theme toggle (S12)", async () => {
    const pill = header(await renderLayout());
    const site = pill.match(/<nav aria-label="Sitio"[\s\S]*?<\/nav>/)?.[0] ?? "";
    const links = [...site.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => [match[1], textOf(match[2] ?? "")]);

    expect(pill).toMatch(/class="[^"]*\bsticky\b/);
    expect(pill).toMatch(/class="[^"]*\brounded-full\b[^"]*\bbackdrop-blur/);
    const brand = pill.match(/<a [^>]*aria-label="ASO Computación Foro, inicio"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";

    expect(brand).toContain('href="/foro"');
    expect(textOf(brand, " ")).toBe("ASO Computación Foro");
    // Read without the tags, the section stays a word of its own: the name above must contain this text.
    expect(brand.replace(/<[^>]*>/g, "").trim()).toBe("ASO Computación Foro");
    expect(links).toEqual([
      ["https://aso-computacion-landing.pages.dev/", "Inicio"],
      ["https://aso-computacion-landing.pages.dev/#inscripciones", "Inscripciones"],
      ["/foro", "Foro"],
    ]);
    expect(site).toMatch(/<a [^>]*href="\/foro"[^>]*aria-current="page"|<a [^>]*aria-current="page"[^>]*href="\/foro"/);
    // The old flat bar is gone: one header, the pill.
    expect(pill).not.toContain("h-14");
  });

  it("keeps the member's avatar menu in the pill, and only the theme toggle for a visitor", async () => {
    const visitor = header(await renderLayout());

    expect(visitor).toContain("data-theme-toggle");
    expect(visitor).not.toContain("Menú de cuenta");

    cookiesMock.mockResolvedValue((await forumMemberJar({ displayName: "Daniela P." })).jar);
    const member = header(await renderLayout());

    // Its own round button in the pill, besides the one inside the account menu.
    expect(member.match(/data-theme-toggle/g)).toHaveLength(2);
    expect(member.replace(/<[^>]*>/g, "")).toMatch(/Menú de cuenta: \S*Daniela P\. Estudiante UNL/);
  });

  it("offers the public site in the account menu where the pill has no room for its links: the installed forum has no address bar", async () => {
    cookiesMock.mockResolvedValue((await forumMemberJar()).jar);

    const pill = header(await renderLayout());
    const menu = pill.slice(pill.indexOf("Menú de cuenta"));
    const links = [...menu.matchAll(/<a ([^>]*)>([\s\S]*?)<\/a>/g)].map((match) => [match[1]?.match(/href="([^"]+)"/)?.[1], textOf(match[2] ?? "")]);

    expect(links).toEqual([
      ["https://aso-computacion-landing.pages.dev/", "Inicio"],
      ["https://aso-computacion-landing.pages.dev/#inscripciones", "Inscripciones"],
    ]);
    // From lg the pill itself lists them.
    expect(menu.match(/<a [^>]*class="[^"]*\blg:hidden\b/g)).toHaveLength(2);
  });

  it("names the signed-in member and offers to sign out", async () => {
    cookiesMock.mockResolvedValue((await forumMemberJar({ displayName: "Daniela P." })).jar);

    const html = await renderLayout();

    expect(html).toContain("Daniela P.");
    expect(html).toContain(">DP<");
    expect(html).toContain("Cerrar sesión");
    expect(html).toContain("contenido");
  });

  it("shows no member and no sign-out to a visitor, and keeps the skip link and the main landmark", async () => {
    const html = await renderLayout();

    expect(html).not.toContain("Cerrar sesión");
    expect(html).toContain('href="#main"');
    expect(html).toContain('<main id="main"');
  });

  it("is a reading column by default and widens only for the pages that mark themselves", async () => {
    const main = (await renderLayout()).match(/<main[^>]*>/)?.[0] ?? "";

    expect(main).toContain("max-w-[62rem]");
    expect(main).toContain("has-[[data-wide]]:max-w-none");
    expect(main).toContain("has-[[data-bleed]]:max-w-none");
  });

  describe("the bottom bar of a phone", () => {
    const bar = (html: string) => html.match(/<nav [^>]*class="forum-tab-bar[\s\S]*?<\/nav>/)?.[0] ?? "";
    const signIn = async () => cookiesMock.mockResolvedValue((await forumMemberJar({ displayName: "Daniela P." })).jar);

    it("comes after the page for a member, and a visitor has none", async () => {
      testForum.store.categories.set("c1", makeForumCategory({ id: "c1", slug: "materias", name: "Materias", description: "Dudas de clase" }));
      expect(bar(await renderLayout())).toBe("");

      await signIn();
      const html = await renderLayout();

      expect(html.indexOf("forum-tab-bar")).toBeGreaterThan(html.indexOf("</main>"));
      expect(bar(html)).toContain('href="/foro/c/materias/nuevo"');
    });

    it("holds the account: named as in the header, showing «Cuenta», with the same menu opening upwards in the page's ink", async () => {
      await signIn();
      const html = bar(await renderLayout());
      const account = html.slice(html.lastIndexOf("<li"));
      const button = account.match(/<button [^>]*aria-haspopup="true"[\s\S]*?<\/button>/)?.[0] ?? "";
      const menu = account.slice(account.indexOf(button) + button.length);

      expect(textOf(button.replace(/<span aria-hidden="true"[^>]*>[^<]*<\/span>/g, ""))).toBe("Menú de cuenta: Daniela P. Estudiante UNL");
      expect(button).toMatch(/<span aria-hidden="true">Cuenta<\/span>/);
      expect(menu.match(/<div [^>]*hidden=""[^>]*>/)?.[0]).toMatch(/class="[^"]*\bforum-tab-panel\b[^"]*\btext-foreground\b/);
      const order = ["Daniela P.", "Modo claro", ">Inicio<", ">Inscripciones<", "Cerrar sesión"].map((text) => menu.replace(/<\/svg>/g, "</svg>>").replace(/<\/a>/g, "<</a>").indexOf(text));
      expect(order).not.toContain(-1);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    it("leaves only the brand in the header of a phone: the header's account is for wider screens", async () => {
      await signIn();

      expect(header(await renderLayout())).toMatch(/<div class="forum-wide-only"><div class="relative"><button [^>]*aria-haspopup="true"/);
    });

    it("loses only «Nuevo» when the categories cannot be read: nothing would catch an error of the layout", async () => {
      await signIn();
      vi.spyOn(testForum.categories, "list").mockRejectedValueOnce(new Error("database down"));
      const html = await renderLayout();

      expect(html).toContain("contenido");
      expect(bar(html)).toContain("Buscar");
      expect(bar(html)).not.toContain("Nuevo");
    });
  });
});
