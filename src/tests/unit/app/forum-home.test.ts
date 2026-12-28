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
    expect(text).toContain("habla con la directiva de la ASO");
    expect(html).not.toContain("¿Con qué vienes?");
    expect(html).not.toContain("Programación");
    expect(html).not.toContain("Hilo secreto de prueba");
    expect(html).not.toContain("Daniela");
    expect(html).not.toContain('role="alert"');
  });

  it("still lets them try another account, and carries the page they came for", async () => {
    await suspendedJar();

    const html = await renderHome(undefined, "/foro/hilo/abc");

    expect(textOf(html)).toContain("Entrar con otra cuenta");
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

  it("asks what they come with: Google's own button, and three answers that are the same way in", async () => {
    const html = await renderHome(undefined, "/foro/hilo/abc");
    const links = [...html.matchAll(/<a [^>]*href="(\/foro\/auth[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];

    expect(textOf(html.match(/<h1[^>]*id="gate-title"[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? "")).toBe("¿Con qué vienes?");
    expect(links.map((link) => textOf(link[2] ?? ""))).toEqual(["Entrar con Google", "No entiendo un tema. Entrar con Google", "Busco equipo. Entrar con Google", "Tengo una idea. Entrar con Google"]);
    expect(new Set(links.map((link) => link[1]))).toEqual(new Set(["/foro/auth/google/start?next=%2Fforo%2Fhilo%2Fabc"]));
    expect(links[0]![0]).toContain('class="google-button');
    expect(textOf(html)).toContain("Solo cuentas @unl.edu.ec.");
  });

  it("links the public site's privacy policy next to the sign-in", async () => {
    expect(await renderHome()).toMatch(/<a [^>]*href="https:\/\/aso-computacion-landing\.pages\.dev\/privacidad\/"[^>]*>Política de privacidad<\/a>/);
  });

  it("shows no sample questions, and says little", async () => {
    const html = await renderHome();
    const text = textOf(html, " ");

    for (const gone of ["Estructuras de Datos", "Postgres", "hackathon", "hace 2 h", "respuestas", "Hilos de ejemplo", "git branch", "HEAD"]) {
      expect(html, gone).not.toContain(gone);
    }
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
  testForum.store.threads.set("t-wsl", makeForumThread({ id: "t-wsl", categoryId: "c2", authorId: "m2", title: "¿Cómo configuro WSL2?", createdAt: minutesAgo(60) }));
  testForum.store.threads.set("t-idea", makeForumThread({ id: "t-idea", categoryId: "c1", authorId: "m2", title: "Ideas para el hackatón", lockedAt: minutesAgo(5), createdAt: minutesAgo(1500) }));
  testForum.store.threads.set("t-fault", makeForumThread({ id: "t-fault", categoryId: "c2", authorId: "m2", title: "Segfault al liberar la lista", bestReplyId: "r1", createdAt: minutesAgo(12) }));
  testForum.store.threads.set("t-hidden", makeForumThread({ id: "t-hidden", categoryId: "c1", authorId: "m2", title: "Hilo oculto por la moderación", hiddenAt: minutesAgo(3) }));
}

/** The questions of the list, in order; the aside has its own. */
const listed = (html: string) => [...(html.match(/<ul aria-label="Preguntas"[\s\S]*?<\/ul>/)?.[0] ?? "").matchAll(/href="\/foro\/hilo\/([^"]+)"/g)].map((match) => match[1]);
const row = (html: string, id: string) => html.match(new RegExp(`<li class="fo-post(?:(?!</li>)[\\s\\S])*/foro/hilo/${id}"[\\s\\S]*?</li>`))?.[0] ?? "";
const emptyBlock = (html: string) => html.match(/<div data-slot="list-empty"[\s\S]*?<\/div><\/div>/)?.[0] ?? "";
const linksOf = (html: string) => [...html.matchAll(/<a ([^>]*)>([\s\S]*?)<\/a>/g)].map((match) => [match[1]?.match(/href="([^"]+)"/)?.[1]?.replace(/&amp;/g, "&"), textOf(match[2] ?? "")]);
const navOf = (html: string, label: string) => html.match(new RegExp(`<nav [^>]*aria-label="${label}"[\\s\\S]*?</nav>|<nav aria-label="${label}"[\\s\\S]*?</nav>`))?.[0] ?? "";
const currentOf = (html: string) => linksOf([...html.matchAll(/<a [^>]*aria-current="page"[^>]*>[\s\S]*?<\/a>/g)].map((match) => match[0]).join(""));

describe("/foro as a member", () => {
  beforeEach(async () => {
    cookiesMock.mockResolvedValue((await forumMemberJar()).jar);
  });

  it("is the questions of every category, newest first, hidden ones never", async () => {
    seedForum();

    const html = await renderQuery({});

    expect(textOf(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? "")).toBe("Foro");
    expect(listed(html)).toEqual(["t-fault", "t-wsl", "t-idea"]);
    expect(html).not.toContain("Hilo oculto por la moderación");
    expect(html).not.toContain("Entrar con Google");
  });

  it("shows of each question who asked, where, when, how it starts, its «Me sirvió», its answers and its state in words", async () => {
    seedForum();
    testForum.store.threads.set("t-wsl", makeForumThread({ ...testForum.store.threads.get("t-wsl")!, body: "No arranca **nada**." }));
    testForum.store.replies.set("r9", makeForumReply({ id: "r9", threadId: "t-wsl", authorId: "m2" }));
    testForum.store.reactions.set("x1", { memberId: "m2", threadId: "t-wsl", replyId: null });

    const html = await renderQuery({});

    expect(textOf(row(html, "t-wsl"), " ")).toMatch(/Kevin L\. Materias hace 1 h ¿Cómo configuro WSL2\? No arranca nada\. Me sirvió 1 1 respuesta$/);
    expect(textOf(row(html, "t-fault"))).toContain("Resuelta");
    expect(textOf(row(html, "t-idea"))).toContain("Cerrada");
    // A category's own list does not repeat it on every question.
    expect(textOf(row(await renderQuery({ categoria: "materias" }), "t-wsl"))).not.toContain("Materias");
  });

  it("has four tabs that keep the category: new, popular, unanswered and resolved", async () => {
    seedForum();
    testForum.store.reactions.set("x1", { memberId: "m2", threadId: "t-wsl", replyId: null });

    const tabs = navOf(await renderQuery({ categoria: "materias" }), "Mostrar");

    expect(linksOf(tabs)).toEqual([
      ["/foro?categoria=materias", "Nuevas"],
      ["/foro?categoria=materias&estado=populares", "Populares"],
      ["/foro?categoria=materias&estado=sin-responder", "Sin responder"],
      ["/foro?categoria=materias&estado=resueltos", "Resueltas"],
    ]);
    expect(currentOf(tabs)).toEqual([["/foro?categoria=materias", "Nuevas"]]);
    expect(currentOf(navOf(await renderQuery({ estado: "resueltos" }), "Mostrar"))).toEqual([["/foro?estado=resueltos", "Resueltas"]]);
    expect(listed(await renderQuery({ estado: "populares" }))[0]).toBe("t-wsl");
    expect(listed(await renderQuery({ estado: "resueltos" }))).toEqual(["t-fault"]);
    // A closed question cannot be answered any more.
    expect(listed(await renderQuery({ estado: "sin-responder" }))).not.toContain("t-idea");
  });

  it("filters by category with links that keep the tab, the current one marked", async () => {
    seedForum();

    const html = await renderQuery({ categoria: "materias", estado: "resueltos" });
    const nav = navOf(html, "Categorías");

    expect(linksOf(nav)).toEqual([
      ["/foro?estado=resueltos", "Todo"],
      ["/foro?categoria=general&estado=resueltos", "General"],
      ["/foro?categoria=materias&estado=resueltos", "Materias"],
      ["/foro?categoria=propuestas&estado=resueltos", "Propuestas"],
    ]);
    expect(currentOf(nav)).toEqual([["/foro?categoria=materias&estado=resueltos", "Materias"]]);
    expect(textOf(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? "")).toBe("Materias");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(listed(await renderQuery({ categoria: "materias" }))).toEqual(["t-fault", "t-wsl"]);
  });

  it("is a 404 for a category that does not exist", async () => {
    seedForum();

    await expect(renderQuery({ categoria: "no-existe" })).rejects.toThrow("NOT_FOUND");
  });

  it("offers «Preguntar» in the category on screen, or in the first one; on a phone the bottom bar has it", async () => {
    seedForum();

    for (const [query, slug] of [[{}, "general"], [{ categoria: "propuestas" }, "propuestas"]] as const) {
      expect((await renderQuery(query)).match(/<div class="forum-wide-only">([\s\S]*?)<\/div>/)?.[1]).toMatch(new RegExp(`href="/foro/c/${slug}/nuevo"[\\s\\S]*Preguntar`));
    }
  });

  it("puts beside the list what others asked and nobody answered, except where the list is that already", async () => {
    seedForum();
    const aside = (html: string) => html.match(/<aside[\s\S]*?<\/aside>/)?.[0] ?? "";

    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t-fault", authorId: "m2" }));
    expect(linksOf(aside(await renderQuery({}))).map(([href]) => href)).toEqual(["/foro/hilo/t-wsl"]);
    expect(aside(await renderQuery({ estado: "sin-responder" }))).toBe("");
  });

  it.each([
    [{ categoria: "propuestas" }, "Aquí todavía no hay preguntas."],
    [{ categoria: "propuestas", estado: "sin-responder" }, "No queda ninguna sin responder."],
    [{ categoria: "propuestas", estado: "resueltos" }, "Todavía no hay preguntas resueltas."],
  ])("says an empty list %j for what it is, with the way to ask", async (query, title) => {
    seedForum();

    const html = await renderQuery(query);

    expect(textOf(emptyBlock(html))).toContain(title);
    expect(linksOf(emptyBlock(html))).toEqual([["/foro/c/propuestas/nuevo", "Preguntar"]]);
    expect(listed(html)).toEqual([]);
  });

  it("says there are no categories yet instead of offering a question nobody can place", async () => {
    const html = await renderQuery({});

    expect(html).toContain("El foro todavía no tiene categorías.");
    expect(html).not.toContain("Preguntar");
    expect(html).not.toContain("<ul");
  });

  it("paginates and keeps the tab and the category in the links", async () => {
    seedForum();
    for (let index = 0; index < FORUM_THREADS_PAGE_SIZE + 2; index += 1) {
      testForum.store.threads.set(`bulk-${index}`, makeForumThread({ id: `bulk-${index}`, categoryId: "c3", title: `Propuesta ${index}`, createdAt: minutesAgo(index) }));
    }

    const first = await renderQuery({ categoria: "propuestas" });
    const last = await renderQuery({ categoria: "propuestas", pagina: "99" });

    expect(first).toContain("Página 1 de 2");
    expect(first).toContain('href="/foro?categoria=propuestas&amp;pagina=2"');
    expect(last).toContain("Página 2 de 2");
    expect(last).toContain('href="/foro?categoria=propuestas"');
  });

  it("D8: the forum is only the forum: no registrations, no events, whatever is open", async () => {
    seedForum();
    await addTestEvent({ title: "Taller de Docker", registrationMode: "unl", registrationCapacity: 60, date: "2099-11-28" });
    await addTestEvent({ title: "Charla abierta al público", registrationMode: "open" });

    const html = await renderQuery({});

    for (const gone of ["Inscripciones", "Eventos", "Taller de Docker", "Charla abierta", 'href="/foro/eventos"', 'href="/inscripciones']) expect(html, gone).not.toContain(gone);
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
  const summary = (html: string) => textOf(html.match(/<p role="status">[\s\S]*?<\/p>/)?.[0] ?? "");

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
    expect(form).toMatch(/<button [^>]*aria-label="Buscar"/);
  });

  it("lists what matches in a title, a body or a reply and says how many for what", async () => {
    const html = await renderQuery({ q: "wsl2" });

    expect(listed(html).sort()).toEqual(["t-fault", "t-wsl"]);
    expect(summary(html)).toBe("2 preguntas para «wsl2»");
    expect(listed(await renderQuery({ q: "wsl2", estado: "resueltos" }))).toEqual(["t-fault"]);
    expect(summary(await renderQuery({ q: "hackatón" }))).toBe("1 pregunta para «hackatón»");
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

  it("offers, when nothing matches, to ask just that, and the whole forum when the search was narrower", async () => {
    const all = await renderQuery({ q: "nada de nada" });
    const narrow = await renderQuery({ q: "nada de nada", categoria: "materias" });
    const tab = await renderQuery({ q: "wsl2", categoria: "general", estado: "resueltos" });

    expect(textOf(emptyBlock(all))).toContain("Nadie lo ha preguntado todavía.");
    expect(linksOf(emptyBlock(all))).toEqual([["/foro/c/general/nuevo?titulo=nada+de+nada", "Preguntar esto"]]);
    expect(linksOf(emptyBlock(narrow))).toEqual([["/foro/c/materias/nuevo?titulo=nada+de+nada", "Preguntar esto"], ["/foro?q=nada+de+nada", "Buscar en todo el foro"]]);
    // Under a tab it only looked there: it does not say that nobody asked.
    expect(textOf(emptyBlock(tab))).not.toContain("Nadie");
  });

  it("never hints at hidden posts", async () => {
    testForum.store.replies.set("r-hidden", makeForumReply({ id: "r-hidden", threadId: "t-wsl", body: "moderación", hiddenAt: minutesAgo(1) }));

    const html = await renderQuery({ q: "moderación" });

    expect(summary(html)).toBe("0 preguntas para «moderación»");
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

  it("puts every forum page under the site bar: the brand with «Foro» and the site links (S12)", async () => {
    const pill = header(await renderLayout());
    const site = pill.match(/<nav aria-label="Sitio"[\s\S]*?<\/nav>/)?.[0] ?? "";
    const links = [...site.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => [match[1], textOf(match[2] ?? "")]);

    expect(pill).toMatch(/class="[^"]*\bsticky\b/);
    // Flat and opaque: white from edge to edge, with no line of its own.
    expect(pill).toMatch(/<header class="(?![^"]*\bborder)[^"]*\bbg-background\b/);
    expect(pill).not.toMatch(/backdrop-blur|shadow-\[/);
    const brand = pill.match(/<a [^>]*aria-label="ASO Computación Foro, inicio"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";

    expect(brand).toContain('href="/foro"');
    expect(textOf(brand, " ")).toBe("ASO Computación");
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

  it("offers in the account menu the member's registrations and another account, and the public site where the pill has no room for its links: the installed forum has no address bar", async () => {
    cookiesMock.mockResolvedValue((await forumMemberJar()).jar);

    const pill = header(await renderLayout());
    const menu = pill.slice(pill.indexOf("Menú de cuenta"));
    const links = [...menu.matchAll(/<a ([^>]*)>([\s\S]*?)<\/a>/g)].map((match) => [match[1]?.match(/href="([^"]+)"/)?.[1], textOf(match[2] ?? "")]);

    expect(links).toEqual([
      ["https://aso-computacion-landing.pages.dev/", "Inicio"],
      ["https://aso-computacion-landing.pages.dev/#inscripciones", "Inscripciones"],
      ["/inscripciones", "Mis entradas"],
      ["/foro/auth/google/start", "Cambiar de cuenta"],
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
      const order = ["Daniela P.", ">Inicio<", ">Inscripciones<", ">Mis entradas<", ">Cambiar de cuenta<", "Cerrar sesión"].map((text) => menu.replace(/<\/svg>/g, "</svg>>").replace(/<\/a>/g, "<</a>").indexOf(text));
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
