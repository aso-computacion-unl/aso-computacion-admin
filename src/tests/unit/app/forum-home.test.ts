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

    expect(text).toContain("Tu cuenta del foro está suspendida");
    expect(text).toContain("escribe a la directiva de ASO");
    expect(html).not.toContain("¿Con qué vienes?");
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
    expect(textOf(await renderHome(), " ")).toContain("¿Con qué vienes?");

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

  it("draws the official Google button from the shared style, under one title in the display face", async () => {
    const html = await renderHome();
    const button = html.match(/<a [^>]*href="\/foro\/auth\/google\/start"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";
    const title = html.match(/<h1[^>]*id="gate-title"[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? "";

    expect(button).toContain('class="google-button');
    expect(button.match(/<a [^>]*>/)?.[0]).not.toMatch(/#[0-9a-f]{3,6}|bg-white|border-white|rgb\(/i);
    expect(title).toMatch(/class="[^"]*\bfont-display\b/);
    expect(textOf(title)).toBe("¿Con qué vienes?");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("goes on with the landing's three sentences, each with what the forum gives back, held by the brackets with the way in", async () => {
    const html = await renderHome();
    const held = html.slice(html.indexOf('data-slot="brackets"'));

    expect([...held.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((voice) => textOf(voice[1] ?? "", " "))).toEqual([
      "No entiendo un tema. Pregunta y te responde alguien que ya pasó esa materia.",
      "Busco equipo. Cuenta qué te falta y encuentra con quién armarlo.",
      "Tengo una idea. Proponla y descubre quién más se suma.",
    ]);
    expect(held).toContain("Entrar con Google");
    expect(html.match(/data-slot="brackets"/g)).toHaveLength(1);
    expect(html).toContain("data-bleed");
  });

  it("has one sign-in action, and the note says only @unl.edu.ec works and the first entry creates the account", async () => {
    const html = await renderHome();

    expect(html.match(/href="\/foro\/auth\/google\/start/g)).toHaveLength(1);
    expect(textOf(html)).toContain("Necesitas tu cuenta @unl.edu.ec. La primera vez se crea tu perfil.");
  });

  it("links the public site's privacy policy next to the sign-in", async () => {
    expect(await renderHome()).toMatch(/<a [^>]*href="https:\/\/aso-computacion-landing\.pages\.dev\/privacidad\/"[^>]*>Política de privacidad<\/a>/);
  });

  it("shows no sample threads, and says little", async () => {
    const html = await renderHome();
    const text = textOf(html, " ");

    for (const gone of ["Estructuras de Datos", "Postgres", "hackathon", "hace 2 h", "respuestas", "Hilos de ejemplo", "git branch", "HEAD"]) {
      expect(html, gone).not.toContain(gone);
    }
    expect(html).not.toContain("inert");
    expect(html).not.toContain('class="branch"');
    expect(text.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(60);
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

    expect(suspended).toContain("Tu cuenta del foro está suspendida");
    expect(suspended).toContain("escribe a la directiva de ASO");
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
  testForum.store.threads.set("t-wsl", makeForumThread({ id: "t-wsl", categoryId: "c2", authorId: "m2", title: "¿Cómo configuro WSL2?", createdAt: minutesAgo(60), lastActivityAt: minutesAgo(60) }));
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

    expect(textOf(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? "")).toBe("Pregunta lo tuyo.");
    expect(html.indexOf("¿Cómo configuro WSL2?")).toBeGreaterThan(-1);
    expect(html.indexOf("¿Cómo configuro WSL2?")).toBeLessThan(html.indexOf("Ideas para el hackatón"));
    expect(html).not.toContain("Segfault al liberar la lista");
    expect(html).not.toContain("Hilo oculto por la moderación");
    expect(html).toContain('href="/foro/hilo/t-wsl"');
    expect(html).toContain("Kevin L.");
    expect(html).toContain("hace 1 h");
    expect(html).not.toContain("Entrar con Google");
  });

  it("names each question's category, and says in words how it is going: solved, closed, its replies or that nobody answered", async () => {
    seedForum();
    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t-fault", authorId: "m2", createdAt: minutesAgo(12) }));

    const html = await renderQuery({});
    const row = (from: string, id: string) => textOf(from.match(new RegExp(`<a [^>]*href="/foro/hilo/${id}"[\\s\\S]*?</a>`))?.[0] ?? "", " ");

    expect(row(html, "t-wsl")).toMatch(/^¿Cómo configuro WSL2\? Materias · Kevin L\. · .*Sé la primera respuesta$/);
    expect(row(html, "t-idea")).toMatch(/Ideas para el hackatón .*Cerrada Sin respuestas$/);
    expect(row(await renderQuery({ estado: "resueltos" }), "t-fault")).toMatch(/Resuelta 1 respuesta , hace 12 min$/);
    // A category's own list leaves the name out: every row is of that category.
    expect(row(await renderQuery({ categoria: "materias" }), "t-wsl")).not.toContain("Materias");
  });

  it("counts both states for the whole forum and switches to the solved questions", async () => {
    seedForum();

    const open = await renderQuery({});
    const solved = await renderQuery({ estado: "resueltos" });

    expect(open).toMatch(/Abiertas<span[^>]*>2<\/span>/);
    expect(open).toMatch(/Resueltas<span[^>]*>1<\/span>/);
    expect(open).toMatch(/aria-current="page"[^>]*href="\/foro"/);
    expect(open).toContain('href="/foro?estado=resueltos"');
    expect(solved).toContain("Segfault al liberar la lista");
    expect(solved).not.toContain("¿Cómo configuro WSL2?");
    expect(solved).toMatch(/aria-current="page"[^>]*href="\/foro\?estado=resueltos"/);
  });

  it("filters by category with links that keep the state, counting only that category", async () => {
    seedForum();

    const html = await renderQuery({ categoria: "materias", estado: "resueltos" });

    expect(html).toContain('aria-label="Categoría"');
    expect(html).toContain('href="/foro?estado=resueltos"');
    expect(html).toContain('href="/foro?categoria=propuestas&amp;estado=resueltos"');
    expect(html).toMatch(/aria-current="page"[^>]*href="\/foro\?categoria=materias&amp;estado=resueltos"/);
    expect(html).toContain("Segfault al liberar la lista");
    expect(html).toMatch(/Abiertas<span[^>]*>1<\/span>/);
    expect(await renderQuery({ categoria: "materias" })).not.toContain("Ideas para el hackatón");
  });

  it("says what the chosen category is for under its name, before the list, and what the forum is for over all of them", async () => {
    seedForum();
    testForum.store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2, description: "Dudas de las materias" }));

    const one = await renderQuery({ categoria: "materias" });
    const all = await renderQuery({});

    expect(one).toMatch(/<h1[^>]*>Materias<\/h1><p[^>]*>Dudas de las materias<\/p>/);
    expect(one.match(/<h1/g)).toHaveLength(1);
    expect(all).toMatch(/<h1[^>]*>Pregunta lo tuyo\.<\/h1><p[^>]*>Materias, proyectos, ideas: alguien de la carrera ya pasó por eso\.<\/p>/);
    expect(all).not.toContain("Dudas de las materias");
  });

  it("shows no description line for a category that has none", async () => {
    seedForum();
    testForum.store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2, description: null }));

    expect(await renderQuery({ categoria: "materias" })).toMatch(/<h1[^>]*>Materias<\/h1><div/);
  });

  it("is a 404 for a category that does not exist", async () => {
    seedForum();

    await expect(renderQuery({ categoria: "no-existe" })).rejects.toThrow("NOT_FOUND");
  });

  it("offers «Preguntar o proponer» as a choice of category, or «Preguntar o proponer en <categoría>» straight to the category it is filtered to", async () => {
    seedForum();

    const all = await renderQuery({});
    const one = await renderQuery({ categoria: "propuestas" });

    for (const slug of ["general", "materias", "propuestas"]) expect(all).toContain(`href="/foro/c/${slug}/nuevo"`);
    expect(all).toContain('aria-haspopup="true"');
    expect(one).toMatch(/<a [^>]*href="\/foro\/c\/propuestas\/nuevo"[^>]*>[\s\S]*?Preguntar o proponer<span[^>]*> en Propuestas<\/span><\/span><\/a>/);
    expect(one).not.toContain('href="/foro/c/materias/nuevo"');
  });

  it("leaves asking and the search to the bottom bar on a phone: the list's own are for wider screens", async () => {
    seedForum();

    const end = (html: string) => html.match(/<div data-slot="list-end"[\s\S]*?<\/section>/)?.[0] ?? "";

    for (const query of [{}, { q: "nada de nada" }, { categoria: "propuestas" }]) {
      const html = await renderQuery(query);

      // Both are in the one block over the list.
      expect(html).toMatch(/<div class="[^"]*\bforum-wide-only\b[^"]*"><form role="search"[\s\S]*?<div data-slot="new-thread">/);
    }

    for (const query of [{}, { q: "nada de nada" }]) expect(end(await renderQuery(query))).toMatch(/<div class="forum-wide-only"><div class="relative"><button/);
  });

  it("says an empty state large, with the real reason and one way out: the other state, counted", async () => {
    seedForum();

    const solved = await renderQuery({ categoria: "materias", estado: "resueltos" });
    const block = (html: string) => html.match(/<div data-slot="list-empty"[\s\S]*?<\/section>/)?.[0] ?? "";

    // Materias has one open thread and one solved: empty only when the open one is gone.
    testForum.store.threads.delete("t-wsl");
    const solvedOnly = await renderQuery({ categoria: "materias" });
    const empty = block(solvedOnly);

    expect(empty).toMatch(/<h2[^>]*>No hay preguntas abiertas en Materias\.<\/h2>/);
    expect(textOf(empty)).toContain("Todas las preguntas ya están resueltas.");
    expect(empty.match(/<a /g)).toHaveLength(1);
    expect(empty).toMatch(/<a [^>]*href="\/foro\?categoria=materias&amp;estado=resueltos"[^>]*>Ver 1 resuelta/);
    // Asking in Materias only at the top, and the filters stay.
    expect(solvedOnly.match(/\/nuevo"/g)).toHaveLength(1);
    expect(textOf(solvedOnly)).toContain("Preguntar o proponer en Materias");
    expect(solvedOnly).toContain("Estado de las preguntas");
    expect(solvedOnly).not.toContain('href="/foro/hilo/');
    expect(solvedOnly).not.toContain("¿No encuentras lo tuyo?");
    expect(solved).toContain('href="/foro/hilo/t-fault"');
  });

  it("offers the open questions from an empty Resueltas, in the plural when there are several", async () => {
    seedForum();
    testForum.store.threads.delete("t-fault");

    const empty = (await renderQuery({ estado: "resueltos" })).match(/<div data-slot="list-empty"[\s\S]*?<\/section>/)?.[0] ?? "";

    expect(empty).toMatch(/<h2[^>]*>No hay preguntas resueltas\.<\/h2>/);
    expect(textOf(empty)).toContain("Una pregunta queda resuelta cuando se marca su mejor respuesta.");
    expect(empty).toMatch(/<a [^>]*href="\/foro"[^>]*>Ver 2 abiertas/);
    expect(empty.match(/<a /g)).toHaveLength(1);
  });

  it("leaves an empty category with no way out but asking in it, at the top", async () => {
    seedForum();

    const html = await renderQuery({ categoria: "propuestas" });
    const empty = html.match(/<div data-slot="list-empty"[\s\S]*?<\/section>/)?.[0] ?? "";

    expect(empty).toMatch(/<h2[^>]*>Todavía no hay preguntas en Propuestas\.<\/h2>/);
    expect(textOf(empty)).toContain("Haz la primera: seguro alguien más tiene la misma duda.");
    expect(empty).not.toContain("<a ");
    expect(html.match(/href="\/foro\/c\/propuestas\/nuevo"/g)).toHaveLength(1);
  });

  it("says so when the forum has no questions yet, and still offers the first one", async () => {
    testForum.store.categories.set("c1", makeForumCategory({ id: "c1", slug: "general", name: "General" }));

    const html = await renderQuery({});

    expect(html).toContain("Todavía no hay preguntas.");
    expect(html).toContain('href="/foro/c/general/nuevo"');
    expect(html).not.toContain("¿No encuentras lo tuyo?");
  });

  it("says there are no categories yet instead of offering a thread nobody can place", async () => {
    const html = await renderQuery({});

    expect(html).toContain("Todavía no hay categorías.");
    expect(html).not.toContain("Preguntar o proponer");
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

  it("puts what the person came to do first: the title, the search and asking, then the filters, the questions and the guide", async () => {
    seedForum();

    const html = await renderQuery({});
    const order = ["<h1", 'role="search"', 'data-slot="new-thread"', 'aria-label="Categoría"', 'aria-label="Estado de las preguntas"', 'href="/foro/hilo/', "Cómo funciona el foro"].map((part) => html.indexOf(part));

    expect(html).toContain("data-wide");
    expect(html).toMatch(/<h1 [^>]*class="[^"]*\bfont-display\b/);
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("lists the categories in one strip, each with its count and no number of its own, the current one marked", async () => {
    seedForum();

    const html = await renderQuery({ categoria: "materias" });
    const strip = html.match(/<nav aria-label="Categoría"[\s\S]*?<\/nav>/)?.[0] ?? "";

    expect([...strip.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map((match) => textOf(match[1] ?? "", " "))).toEqual(["Todas 3 preguntas", "General 1 pregunta", "Materias 2 preguntas", "Propuestas 0 preguntas"]);
    expect(strip).toMatch(/<a [^>]*aria-current="page"[^>]*href="\/foro\?categoria=materias"/);
    expect(strip.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html.match(/<nav aria-label="Categoría"/g)).toHaveLength(1);
  });

  it("explains how the forum works with what it really does: ask, mark the best answer, report", async () => {
    seedForum();

    const guide = (await renderQuery({})).match(/<aside[^>]*aria-labelledby="how-it-works-title"[^>]*>[\s\S]*?<\/aside>/)?.[0] ?? "";

    expect(guide).toContain("Cómo funciona el foro");
    expect(guide).toContain("Pregunta o propón");
    expect(guide).toContain("Marca la mejor respuesta");
    expect(guide).toContain("Reporta lo que incumpla las reglas");
    expect(guide.match(/<li/g)).toHaveLength(3);
  });

  it("ends a list that has threads with a prompt to start one, after its last row, and not on an empty list", async () => {
    seedForum();

    const html = await renderQuery({});
    const prompt = html.match(/<div data-slot="list-end"[^>]*>[\s\S]*?¿No encuentras lo tuyo\?[\s\S]*?Preguntar o proponer/)?.[0] ?? "";

    expect(prompt).toContain("Escríbelo y otros estudiantes lo verán aquí.");
    expect(html.indexOf("</ul>")).toBeLessThan(html.indexOf('data-slot="list-end"'));
    expect(html.lastIndexOf('href="/foro/hilo/')).toBeLessThan(html.indexOf("¿No encuentras lo tuyo?"));
    expect(await renderQuery({ categoria: "propuestas" })).not.toContain("¿No encuentras lo tuyo?");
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
    expect(textOf(form.match(/<button[\s\S]*?<\/button>/)?.[0] ?? "")).toBe("Buscar");
  });

  it("lists what matches in a title, a body or a reply, says how many for what, and counts the tabs with the search", async () => {
    const open = await renderQuery({ q: "wsl2" });
    const solved = await renderQuery({ q: "wsl2", estado: "resueltos" });

    expect(listHeading(open)).toBe('2 resultados para "wsl2"');
    expect(open).toMatch(/Abiertas<span[^>]*>1<\/span>/);
    expect(open).toMatch(/Resueltas<span[^>]*>1<\/span>/);
    expect(open).toContain('href="/foro/hilo/t-wsl"');
    expect(open).not.toContain('href="/foro/hilo/t-idea"');
    expect(solved).toContain('href="/foro/hilo/t-fault"');
    expect(listHeading(await renderQuery({ q: "hackatón" }))).toBe('1 resultado para "hackatón"');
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

    expect(textOf(block).replace(/&quot;/g, '"')).toContain('No hay preguntas abiertas para "wsl2" en Materias.');
    expect(block).toMatch(/<a [^>]*href="\/foro\?categoria=materias&amp;estado=resueltos&amp;q=wsl2"[^>]*>Ver 1 resuelta/);
    expect(block).toMatch(/<a [^>]*href="\/foro\?q=wsl2"[^>]*>Buscar en todas las categorías/);
    expect(block).toMatch(/<a [^>]*href="\/foro\?categoria=materias"[^>]*>Quitar búsqueda/);
    expect(block).toContain("¿No encuentras lo tuyo?");
    expect(block).toContain('href="/foro/c/materias/nuevo"');
  });

  it("leaves out the ways that lead nowhere when nothing matches in the whole forum, and never hints at hidden posts", async () => {
    testForum.store.replies.set("r-hidden", makeForumReply({ id: "r-hidden", threadId: "t-wsl", body: "moderación", hiddenAt: minutesAgo(1) }));

    const html = await renderQuery({ q: "moderación" });
    const block = empty(html);

    expect(textOf(block).replace(/&quot;/g, '"')).toContain('No hay preguntas para "moderación".');
    expect(block).not.toMatch(/Ver \d/);
    expect(block).not.toContain("todas las categorías");
    expect(block).toMatch(/<a [^>]*href="\/foro"[^>]*>Quitar búsqueda/);
    expect(html).toMatch(/Abiertas<span[^>]*>0<\/span>/);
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

  it("puts every forum page under the floating site bar: the brand with «Foro» and the site links (S12)", async () => {
    const pill = header(await renderLayout());
    const site = pill.match(/<nav aria-label="Sitio"[\s\S]*?<\/nav>/)?.[0] ?? "";
    const links = [...site.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => [match[1], textOf(match[2] ?? "")]);

    expect(pill).toMatch(/class="[^"]*\bsticky\b/);
    // Flat and opaque: paper with an ink edge, so it reads over the blue band too.
    expect(pill).toMatch(/class="[^"]*\bborder-foreground\b[^"]*\bbg-background\b/);
    expect(pill).not.toMatch(/backdrop-blur|shadow-\[/);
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

  it("keeps the member's avatar menu in the bar, and none for a visitor", async () => {
    const visitor = header(await renderLayout());

    expect(visitor).not.toContain("Menú de cuenta");

    cookiesMock.mockResolvedValue((await forumMemberJar({ displayName: "Daniela P." })).jar);
    const member = header(await renderLayout());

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
      const order = ["Daniela P.", ">Inicio<", ">Inscripciones<", "Cerrar sesión"].map((text) => menu.replace(/<\/svg>/g, "</svg>>").replace(/<\/a>/g, "<</a>").indexOf(text));
      expect(order).not.toContain(-1);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    it("leaves only the brand in the header of a phone: the header's account is for wider screens", async () => {
      await signIn();

      expect(header(await renderLayout())).toMatch(/<div class="forum-wide-only"><div class="relative"><button [^>]*aria-haspopup="true"/);
    });

    it("loses only «Preguntar» when the categories cannot be read: nothing would catch an error of the layout", async () => {
      await signIn();
      vi.spyOn(testForum.categories, "list").mockRejectedValueOnce(new Error("database down"));
      const html = await renderLayout();

      expect(html).toContain("contenido");
      expect(bar(html)).toContain("Buscar");
      expect(bar(html)).not.toContain("Preguntar");
    });
  });
});
