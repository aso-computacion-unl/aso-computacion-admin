import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock, redirectMock, notFoundMock } = vi.hoisted(() => ({
  cookiesMock: vi.fn(),
  redirectMock: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`);
  }),
  notFoundMock: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/headers", () => ({ cookies: cookiesMock, headers: vi.fn(async () => new Headers()) }));
vi.mock("next/navigation", () => ({ redirect: redirectMock, notFound: notFoundMock, useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }) }));

import ThreadPage, { generateMetadata } from "../../../../app/foro/hilo/[id]/page";
import { makeForumCategory, makeForumMember, makeForumReply, makeForumThread } from "@/tests/fakes/in-memory-forum";
import { cookieJar, forumMemberJar, stubForumSecrets } from "@/tests/support/forum-page";
import { testForum } from "@/tests/support/test-forum";

const NOW = new Date();
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

const textOf = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const render = (id: string) => ThreadPage({ params: Promise.resolve({ id }) }).then((element) => renderToStaticMarkup(element));

/** The `memberId` props found anywhere in the element tree the page returned (before it renders): what the page hands the browser. */
function memberIdProps(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(memberIdProps);
  if (typeof node !== "object" || node === null || !("props" in node)) return [];

  const props = (node as { props: { memberId?: unknown; children?: unknown } }).props;

  return [...(typeof props.memberId === "string" ? [props.memberId] : []), ...memberIdProps(props.children)];
}

let viewerId = "";

function seedThread(overrides: Parameters<typeof makeForumThread>[0] = {}) {
  testForum.store.categories.set("c1", makeForumCategory({ id: "c1", slug: "programacion", name: "Programación" }));
  testForum.members.members.set("m2", makeForumMember({ id: "m2", email: "mateo@unl.edu.ec", googleSub: "sub-2", displayName: "Mateo R." }));
  testForum.store.threads.set(
    "t1",
    makeForumThread({ id: "t1", categoryId: "c1", authorId: "m2", title: "Segmentation fault al liberar memoria", body: "Mi programa revienta **al final**.", createdAt: minutesAgo(120), ...overrides }),
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  stubForumSecrets();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const viewer = await forumMemberJar({ displayName: "Daniela P." });
  viewerId = viewer.memberId;
  cookiesMock.mockResolvedValue(viewer.jar);
});

describe("a thread page", () => {
  it("hands the reply box the id of the member reading, which owns the draft kept in the browser (D5)", async () => {
    seedThread();

    expect(memberIdProps(await ThreadPage({ params: Promise.resolve({ id: "t1" }) }))).toEqual([viewerId]);
  });

  it("is for members: a visitor goes to the sign-in at /foro, which brings them back to this thread", async () => {
    seedThread();
    cookiesMock.mockResolvedValue(cookieJar({}));

    await expect(render("t1")).rejects.toThrow("REDIRECT /foro?next=%2Fforo%2Fhilo%2Ft1");
  });

  it("sends a member suspended since they signed in to the sign-in, where the suspension is explained", async () => {
    seedThread();
    testForum.members.members.set(viewerId, makeForumMember({ id: viewerId, email: "dani@unl.edu.ec", googleSub: "sub-dani", displayName: "Daniela P.", status: "SUSPENDED", suspendedAt: new Date() }));

    await expect(render("t1")).rejects.toThrow("REDIRECT /foro?next=%2Fforo%2Fhilo%2Ft1");
  });

  it.each([
    ["an unknown thread", () => undefined, "nope"],
    [
      "a thread the moderation hid",
      () => seedThread({ hiddenAt: new Date() }),
      "t1",
    ],
  ])("is a 404 for %s", async (_label, setup, id) => {
    setup();

    await expect(render(id)).rejects.toThrow("NOT_FOUND");
  });

  it("titles the page with the thread and shows the title, the author, the category crumb and the opening post", async () => {
    seedThread();

    const html = await render("t1");

    expect(await generateMetadata({ params: Promise.resolve({ id: "t1" }) })).toEqual({ title: "Segmentation fault al liberar memoria" });
    expect(html).toContain("<h1");
    expect(html).toContain("Segmentation fault al liberar memoria");
    expect(html).toContain("Mateo R.");
    expect(html).toContain("<strong>al final</strong>");
    expect(html).toMatch(/href="\/foro\?categoria=programacion"[^>]*>.*Programación/);
    expect(textOf(html)).toContain("0 respuestas");
  });

  it("shows the replies oldest first, with the count", async () => {
    seedThread();
    testForum.store.replies.set("r2", makeForumReply({ id: "r2", threadId: "t1", authorId: "m2", body: "Segunda", createdAt: minutesAgo(30) }));
    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2", body: "Primera", createdAt: minutesAgo(60) }));
    testForum.store.replies.set("r3", makeForumReply({ id: "r3", threadId: "t1", authorId: "m2", body: "Oculta", createdAt: minutesAgo(10), hiddenAt: new Date() }));

    const html = await render("t1");

    expect(html.indexOf("Primera")).toBeGreaterThan(-1);
    expect(html.indexOf("Primera")).toBeLessThan(html.indexOf("Segunda"));
    expect(html).not.toContain("Oculta");
    expect(textOf(html)).toContain("2 respuestas");
    expect(html).toContain('id="respuesta-r1"');
  });

  it("says in words that a question is resolved, closed, both or neither", async () => {
    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2", body: "Guarda el siguiente antes de liberar" }));
    const chips = async (thread: Parameters<typeof makeForumThread>[0]) => {
      seedThread(thread);
      return [...(await render("t1")).matchAll(/<span class="fo-chip[^"]*">([\s\S]*?)<\/span>/g)].map((match) => textOf(match[1] ?? ""));
    };

    expect(await chips({})).toEqual([]);
    expect(await chips({ bestReplyId: "r1" })).toEqual(["Resuelta"]);
    expect(await chips({ lockedAt: new Date() })).toEqual(["Cerrada"]);
    expect(await chips({ bestReplyId: "r1", lockedAt: new Date() })).toEqual(["Resuelta", "Cerrada"]);
  });

  it("does not claim a solution for a thread without a best answer", async () => {
    seedThread();

    const html = await render("t1");

    expect(html).not.toContain("Resuelta");
    expect(html).not.toContain("Mejor respuesta");
  });

  it("puts the best answer first, once and marked, and leaves the others in their order", async () => {
    seedThread({ bestReplyId: "r2" });
    for (const [index, id] of ["r1", "r2", "r3"].entries()) {
      testForum.store.replies.set(id, makeForumReply({ id, threadId: "t1", authorId: "m2", body: `Cuerpo ${id}`, createdAt: minutesAgo(60 - index) }));
    }

    const html = await render("t1");
    const rows = [...html.matchAll(/<li id="respuesta-(r\d)"([\s\S]*?)<\/li>/g)];

    expect(rows.map((row) => row[1])).toEqual(["r2", "r1", "r3"]);
    expect(rows.map((row) => row[2]!.includes("Mejor respuesta"))).toEqual([true, false, false]);
    expect(html.split("Cuerpo r2")).toHaveLength(2);
  });

  it("folds the middle of a long conversation, with every reply in the page and in order", async () => {
    seedThread();
    const add = (from: number, to: number) => {
      for (let n = from; n <= to; n += 1) testForum.store.replies.set(`n${n}`, makeForumReply({ id: `n${n}`, threadId: "t1", authorId: "m2", body: `Cuerpo ${n}`, createdAt: minutesAgo(100 - n) }));
    };
    const order = (html: string) => [...html.matchAll(/<li id="respuesta-n(\d+)"/g)].map((match) => Number(match[1]));

    add(1, 10);
    expect(await render("t1")).not.toContain("<details");

    add(11, 11);
    const html = await render("t1");
    const fold = html.match(/<details[\s\S]*?<\/details>/)?.[0] ?? "";

    expect(textOf(fold)).toContain("Ver 5 respuestas más");
    expect(order(fold)).toEqual([4, 5, 6, 7, 8]);
    expect(order(html)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("offers more of the same category beside it, without itself, the hidden ones or another category's", async () => {
    seedThread();
    testForum.store.categories.set("c2", makeForumCategory({ id: "c2", slug: "general", name: "General" }));
    testForum.store.threads.set("t2", makeForumThread({ id: "t2", categoryId: "c1", title: "Otra de programación" }));
    testForum.store.threads.set("t3", makeForumThread({ id: "t3", categoryId: "c1", title: "Oculta", hiddenAt: new Date() }));
    testForum.store.threads.set("t4", makeForumThread({ id: "t4", categoryId: "c2", title: "De otra categoría" }));

    const aside = (await render("t1")).match(/<aside[\s\S]*?<\/aside>/)?.[0] ?? "";

    expect(textOf(aside)).toMatch(/^Más de Programación/);
    expect([...aside.matchAll(/href="([^"]+)"/g)].map((match) => match[1])).toEqual(["/foro/hilo/t2"]);
  });

  it("offers the reply form right under the question, before the replies", async () => {
    seedThread();
    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2" }));

    const html = await render("t1");

    expect(html).toContain("Tu respuesta");
    expect(html.indexOf("</h1>")).toBeLessThan(html.indexOf('id="responder"'));
    expect(html.indexOf('id="responder"')).toBeLessThan(html.indexOf('id="respuesta-r1"'));
    expect(html).not.toContain("Conversación cerrada");
  });

  it("says a locked thread is closed and offers no way to reply there", async () => {
    seedThread({ lockedAt: new Date() });

    const html = await render("t1");

    expect(html).not.toContain("Tu respuesta");
    expect(html).toContain("Conversación cerrada.");
    expect(html).not.toContain('id="responder"');
  });

  it("marks the viewer's own posts and shows when a post was edited", async () => {
    seedThread({ authorId: viewerId, editedAt: minutesAgo(5) });

    const html = await render("t1");

    expect(html).toContain("(tú)");
    expect(html).toContain("editado");
  });

  describe("the controls under each post", () => {
    const reply = (id: string, authorId: string, createdAt = minutesAgo(60)) => testForum.store.replies.set(id, makeForumReply({ id, threadId: "t1", authorId, body: `Cuerpo ${id}`, createdAt }));
    const count = (html: string, text: string) => html.split(text).length - 1;

    it("offers «Reportar» on other people's posts and not on the viewer's own", async () => {
      seedThread();
      reply("r1", "m2");
      reply("r2", viewerId, minutesAgo(30));

      const html = await render("t1");

      // The opening post and the reply of m2 are not the viewer's; the viewer's own reply is.
      expect(count(html, ">Reportar<")).toBe(2);
    });

    it("shows «Me sirvió» with its count on the opening post and on every reply, pressed when the viewer left one (D2)", async () => {
      seedThread();
      reply("r1", "m2");
      reply("r2", "m2", minutesAgo(30));
      testForum.store.reactions.set("x0", { memberId: "m2", threadId: "t1", replyId: null });
      testForum.store.reactions.set("x1", { memberId: "m2", threadId: null, replyId: "r1" });
      testForum.store.reactions.set("x2", { memberId: viewerId, threadId: null, replyId: "r1" });

      const html = await render("t1");

      expect(count(html, ">Me sirvió ")).toBe(3);
      const buttons = html.split("<button").filter((part) => part.includes("Me sirvió"));

      expect(buttons).toHaveLength(3);
      // The opening post first: one reaction, not the viewer's.
      expect(buttons[0]).toContain('aria-pressed="false"');
      expect(buttons[0]).toContain(">1</span>");
      expect(buttons[1]).toContain('aria-pressed="true"');
      expect(buttons[1]).toContain(">2</span>");
      expect(buttons[2]).toContain('aria-pressed="false"');
      expect(buttons[2]).toContain(">0</span>");
    });

    it("offers «Editar» only on the viewer's own posts, the opening post included (D2)", async () => {
      seedThread({ authorId: viewerId });
      reply("r1", "m2");
      reply("r2", viewerId, minutesAgo(30));

      const html = await render("t1");
      const opening = html.slice(0, html.indexOf('id="respuesta-r1"'));
      const others = html.slice(html.indexOf('id="respuesta-r1"'), html.indexOf('id="respuesta-r2"'));
      const ownReply = html.slice(html.indexOf('id="respuesta-r2"'));

      expect(count(html, ">Editar<")).toBe(2);
      expect(opening).toContain(">Editar<");
      expect(others).not.toContain(">Editar<");
      expect(ownReply).toContain(">Editar<");
    });

    it("offers no «Editar» on someone else's thread", async () => {
      seedThread();
      reply("r1", "m2");

      expect(await render("t1")).not.toContain(">Editar<");
    });

    it("offers no «Editar» on a locked thread, where the server refuses edits", async () => {
      seedThread({ authorId: viewerId, lockedAt: new Date() });
      reply("r1", viewerId);

      expect(await render("t1")).not.toContain(">Editar<");
    });

    it("lets only the thread's author mark a reply as the best answer", async () => {
      seedThread({ authorId: viewerId });
      reply("r1", "m2");

      expect(await render("t1")).toContain("Mejor respuesta");

      testForum.store.threads.set("t1", makeForumThread({ id: "t1", categoryId: "c1", authorId: "m2", createdAt: minutesAgo(120) }));

      expect(await render("t1")).not.toContain("Mejor respuesta");
    });

    it("offers to take the mark back on the best answer, and to mark the others", async () => {
      seedThread({ authorId: viewerId, bestReplyId: "r1" });
      reply("r1", "m2");
      reply("r2", "m2", minutesAgo(30));

      const html = await render("t1");

      expect(count(html, ">Quitar mejor respuesta<")).toBe(1);
      expect(count(html, "</svg>Mejor respuesta</button>")).toBe(1);
    });

    it("keeps reactions and reports but no best-answer button on a locked thread", async () => {
      seedThread({ authorId: viewerId, lockedAt: new Date() });
      reply("r1", "m2");

      const html = await render("t1");

      expect(html).not.toMatch(/mejor respuesta/i);
      expect(html).toContain("Me sirvió");
      expect(html).toContain(">Reportar<");
      expect(html).not.toContain("Tu respuesta");
    });

    it("never shows who reacted", async () => {
      seedThread();
      reply("r1", "m2");
      testForum.store.reactions.set("x1", { memberId: "m2", threadId: null, replyId: "r1" });

      const html = await render("t1");

      expect(html).not.toContain("Mateo R. le sirvió");
      expect(html).not.toContain("reaccion");
    });
  });

  describe("a reply the moderation hid (D4)", () => {
    const PLACEHOLDER = "Respuesta oculta por la moderación";
    const HIDDEN_BODY = "Texto que la moderación ocultó con insultos";

    function seedWithHiddenReply(threadOverrides: Parameters<typeof makeForumThread>[0] = {}) {
      seedThread({ authorId: viewerId, ...threadOverrides });
      testForum.members.members.set("m3", makeForumMember({ id: "m3", email: "cris@unl.edu.ec", googleSub: "sub-3", displayName: "Cristóbal Oculto" }));
      testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2", body: "Primera visible", createdAt: minutesAgo(60) }));
      testForum.store.replies.set("r2", makeForumReply({ id: "r2", threadId: "t1", authorId: "m3", body: HIDDEN_BODY, createdAt: minutesAgo(40), hiddenAt: new Date() }));
      testForum.store.replies.set("r3", makeForumReply({ id: "r3", threadId: "t1", authorId: "m2", body: "Tercera visible", createdAt: minutesAgo(20) }));
      testForum.store.reactions.set("x1", { memberId: "m2", threadId: null, replyId: "r2" });
    }

    /** Every string in the element tree the page returns: what React would serialise to the browser as props, not only the markup. */
    function everyString(node: unknown, seen = new Set<unknown>()): string[] {
      if (typeof node === "string") return [node];
      if (typeof node !== "object" || node === null || seen.has(node)) return [];

      seen.add(node);

      return Object.values(node).flatMap((value) => everyString(value, seen));
    }

    it("leaves the placeholder in its place, in order, and nothing of the reply", async () => {
      seedWithHiddenReply();

      const html = await render("t1");

      expect(html).toContain(PLACEHOLDER);
      expect(html.indexOf("Primera visible")).toBeLessThan(html.indexOf(PLACEHOLDER));
      expect(html.indexOf(PLACEHOLDER)).toBeLessThan(html.indexOf("Tercera visible"));
      expect(html).not.toContain(HIDDEN_BODY);
      expect(html).not.toContain("Cristóbal");
      expect(textOf(html)).toContain("2 respuestas");
    });

    it("has no author actions, no reaction and no report on it", async () => {
      seedWithHiddenReply();

      const html = await render("t1");
      const placeholder = html.slice(html.indexOf('id="respuesta-r2"'), html.indexOf('id="respuesta-r3"'));

      expect(placeholder).toContain(PLACEHOLDER);
      expect(placeholder).not.toMatch(/Me sirvió|Reportar|mejor respuesta|Editar|<button/i);
      // The two visible replies keep theirs, and the opening post has its «Me sirvió».
      expect(html.split(">Me sirvió ")).toHaveLength(4);
      expect(html.split(">Reportar<")).toHaveLength(3);
      expect(html.split("Mejor respuesta")).toHaveLength(3);
    });

    it("never hands the hidden text, its author or its reactions to a component, which is what reaches the browser", async () => {
      seedWithHiddenReply();

      const tree = await ThreadPage({ params: Promise.resolve({ id: "t1" }) });
      const strings = everyString(tree).join("\n");

      expect(strings).toContain("Primera visible");
      expect(strings).not.toContain(HIDDEN_BODY);
      expect(strings).not.toContain("Cristóbal");
    });

    it("leaves the placeholder in its own place, unmarked, when the thread still points at a hidden reply", async () => {
      seedWithHiddenReply({ bestReplyId: "r2" });

      const html = await render("t1");

      expect([...html.matchAll(/<li id="respuesta-(r\d)"/g)].map((match) => match[1])).toEqual(["r1", "r2", "r3"]);
      expect(html).toContain(PLACEHOLDER);
      expect(html).not.toContain("fo-best-mark");
      expect(html).not.toContain(HIDDEN_BODY);
      expect(html).not.toContain("Cristóbal");
    });
  });

  it("never prints an email or a member id", async () => {
    seedThread();
    testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2" }));

    const html = await render("t1");

    expect(html).not.toContain("@unl.edu.ec");
    expect(html).not.toContain("m2");
  });
});
