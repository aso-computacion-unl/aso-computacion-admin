import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock } = vi.hoisted(() => ({ cookiesMock: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: cookiesMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));

import AdminForumReportsPage, { dynamic } from "../../../../app/admin/foro/reportes/page";
import { FORUM_REPORTS_PAGE_SIZE } from "@/application";
import { cookieJar } from "@/tests/support/action-policy";
import { makeForumCategory, makeForumMember, makeForumReply, makeForumReport, makeForumThread } from "@/tests/fakes/in-memory-forum";
import { signInAs } from "@/tests/support/test-auth";
import { testForum } from "@/tests/support/test-forum";

const render = async (searchParams: Record<string, string> = {}) => renderToStaticMarkup(await AdminForumReportsPage({ searchParams: Promise.resolve(searchParams) }));

beforeEach(async () => {
  vi.stubEnv("ADMIN_SECRET", "test-secret-test-secret-test-secret-1234");
  testForum.members.members.set("m1", makeForumMember({ id: "m1", displayName: "Ana", email: "ana@unl.edu.ec", googleSub: "s1" }));
  testForum.members.members.set("m2", makeForumMember({ id: "m2", displayName: "Beto", email: "beto@unl.edu.ec", googleSub: "s2" }));
  testForum.store.categories.set("cat-1", makeForumCategory());
  testForum.store.threads.set("t1", makeForumThread({ id: "t1", authorId: "m1", title: "Duda de arrays", body: "<script>alert(1)</script> hola" }));
  testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2", body: "Pruebe con map" }));
  cookieJar(cookiesMock, await signInAs("EDITOR"));
});

const addMember = (id: string) => testForum.members.members.set(id, makeForumMember({ id, email: `${id}@unl.edu.ec`, googleSub: `s${id}`, displayName: `X${id}` }));

/** `count` reported threads, the first waiting longest. */
function addReports(count: number) {
  for (let index = 0; index < count; index += 1) {
    testForum.store.threads.set(`x${index}`, makeForumThread({ id: `x${index}`, authorId: "m1", title: `Pregunta ${index}.` }));
    testForum.store.reports.set(`p${index}`, makeForumReport({ id: `p${index}`, reporterId: "m2", threadId: `x${index}`, createdAt: new Date(2026, 9, 1, 0, index) }));
  }
}

const cards = (html: string) => html.split('<article data-slot="report-card"').slice(1);
const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const closed = (id: string, overrides: Parameters<typeof makeForumReport>[0] = {}) =>
  testForum.store.reports.set(id, makeForumReport({ id, reporterId: "m2", threadId: "t1", status: "RESOLVED", resolvedAt: new Date(), resolvedBy: "test-editor", ...overrides }));

describe("the forum report queue page", () => {
  it("is never cached", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("shows a reported post as text, with who wrote it, where, who reported it and why, and no email", async () => {
    testForum.store.reports.set("p1", makeForumReport({ id: "p1", reporterId: "m2", threadId: "t1", reason: "Es spam" }));

    const html = await render();
    const [card] = cards(html);

    expect(text(card!)).toMatch(/Ana Programación .*Duda de arrays .*hola Es spam Beto,/);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toMatch(/@unl|googleSub/);
  });

  it("names the thread of a reported reply and quotes the reply", async () => {
    testForum.store.reports.set("p1", makeForumReport({ id: "p1", reporterId: "m1", threadId: null, replyId: "r1" }));

    expect(text(cards(await render())[0]!)).toMatch(/Beto .*Respuesta en: Duda de arrays Pruebe con map/);
  });

  it("puts the reports on one post in one card, with one decision", async () => {
    addMember("m3");
    testForum.store.reports.set("p1", makeForumReport({ id: "p1", reporterId: "m2", threadId: "t1", reason: "Es spam" }));
    testForum.store.reports.set("p2", makeForumReport({ id: "p2", reporterId: "m3", threadId: "t1", reason: "Ofensivo" }));

    const html = await render();

    expect(cards(html)).toHaveLength(1);
    expect(text(html)).toMatch(/2 reportes Es spam Beto, .* Ofensivo Xm3,/);
    expect(html.match(/data-decide/g)).toHaveLength(1);
    expect(html).toMatch(/Por revisar<small[^>]*>1</);
  });

  it("folds the rest of a long post under «Ver todo», and offers it for no short one", async () => {
    testForum.store.threads.set("t1", makeForumThread({ id: "t1", authorId: "m1", body: `${"palabra ".repeat(60)}FIN DEL TEXTO` }));
    testForum.store.reports.set("p1", makeForumReport({ id: "p1", reporterId: "m2", threadId: "t1" }));

    const long = await render();

    expect(long).toMatch(/<summary[\s\S]*Ver todo[\s\S]*<\/summary><blockquote>[^<]*FIN DEL TEXTO<\/blockquote><\/details>/);
    expect(/<summary[\s\S]*?<\/summary>/.exec(long)?.[0]).not.toContain("FIN DEL TEXTO");

    testForum.store.threads.set("t1", makeForumThread({ id: "t1", authorId: "m1", body: "Corto" }));

    expect(await render()).not.toContain("Ver todo");
  });

  it("lists the posts that wait, the oldest report first, twenty at a time", async () => {
    addReports(FORUM_REPORTS_PAGE_SIZE + 1);

    const first = await render();
    const second = await render({ pagina: "2" });

    expect(cards(first)).toHaveLength(FORUM_REPORTS_PAGE_SIZE);
    expect(first.indexOf("Pregunta 0.")).toBeLessThan(first.indexOf("Pregunta 1."));
    expect(first).toContain('href="/admin/foro/reportes?pagina=2"');
    expect(cards(second)).toHaveLength(1);
    expect(second).toContain(`Pregunta ${FORUM_REPORTS_PAGE_SIZE}.`);
    expect(cards(await render({ pagina: "999" }))).toHaveLength(1);
  });

  it("tags the state a post is already in", async () => {
    testForum.members.members.set("m2", makeForumMember({ id: "m2", displayName: "Beto", email: "beto@unl.edu.ec", googleSub: "s2", status: "SUSPENDED", suspendedAt: new Date() }));
    testForum.store.threads.set("t1", makeForumThread({ id: "t1", authorId: "m1", lockedAt: new Date() }));
    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2", hiddenAt: new Date() }));
    testForum.store.reports.set("p1", makeForumReport({ id: "p1", reporterId: "m1", threadId: null, replyId: "r1" }));

    expect(text(await render())).toMatch(/Cerrada Suspendido Oculta/);
  });

  it("says when there is nothing to review, and nothing reviewed", async () => {
    expect(await render()).toContain("Todo al día.");
    expect(await render({ estado: "cerrados" })).toContain("Nada revisado todavía.");
  });

  it("shows how each decision ended, who took it and the note, with nothing left to decide", async () => {
    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2", body: "Compra ya", hiddenAt: new Date() }));
    closed("p1", { reporterId: "m1", threadId: null, replyId: "r1", reason: "Es spam", resolutionNote: "Reincide" });
    closed("p2", { status: "DISMISSED", resolvedBy: null, resolvedAt: new Date(Date.now() - 60_000) });
    closed("p3", { resolvedAt: new Date(Date.now() - 120_000), resolvedBy: "ghost" });

    const html = await render({ estado: "cerrados" });
    const [hidden, kept, solved] = cards(html).map(text);

    expect(hidden).toMatch(/Compra ya Es spam Ana, .*Nota Reincide Oculta Test EDITOR, hace un momento Mostrar la respuesta de Beto$/);
    expect(kept).toMatch(/Se quedó Acceso de emergencia, hace 1 min$/);
    expect(solved).toMatch(/Resuelto Usuario eliminado, hace 2 min$/);
    expect(html).not.toContain("data-decide");
    expect(html).not.toMatch(/@unl|googleSub|test-editor/);
  });

  it("says a post is hidden also when the decision was to leave it", async () => {
    testForum.store.threads.set("t1", makeForumThread({ id: "t1", authorId: "m1", hiddenAt: new Date() }));
    closed("p1", { status: "DISMISSED" });

    expect(text(await render({ estado: "cerrados" }))).toMatch(/Oculta .*Se quedó/);
  });

  it("counts what waits on both tabs, and pages the decisions keeping the state", async () => {
    addReports(2);
    for (let index = 0; index <= FORUM_REPORTS_PAGE_SIZE; index += 1) closed(`c${index}`, { resolvedAt: new Date(2026, 9, 1, 0, index) });

    const html = await render({ estado: "cerrados" });

    expect(html).toMatch(/Por revisar<small[^>]*>2</);
    expect(html).toMatch(/aria-current="page"[^>]*>Revisados</);
    expect(html).toContain("Página 1 de 2");
    expect(html).toContain('href="/admin/foro/reportes?estado=cerrados&amp;pagina=2"');
    expect(await render({ estado: "cerrados", pagina: "2" })).toContain('href="/admin/foro/reportes?estado=cerrados"');
  });

  it("gives the tab of the categories to an administrator and not to an editor", async () => {
    expect(await render()).not.toContain("/admin/foro/categorias");

    cookieJar(cookiesMock, await signInAs("ADMIN"));

    expect(await render()).toContain('href="/admin/foro/categorias"');
  });

  it("sends a visitor without a session to the login", async () => {
    cookieJar(cookiesMock, undefined);

    await expect(render()).rejects.toThrow("REDIRECT /login");
  });
});
