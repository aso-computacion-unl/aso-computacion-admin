import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { NotFoundError } from "@/application/use-cases/use-case-error";
import { prisma } from "@/infrastructure/prisma/client";
import { ForumCategoryPrismaRepository } from "@/infrastructure/repositories/forum-category-prisma.repository";
import { ForumMemberPrismaRepository } from "@/infrastructure/repositories/forum-member-prisma.repository";
import { ForumPostPrismaRepository } from "@/infrastructure/repositories/forum-post-prisma.repository";
import { ForumSessionPrismaRepository } from "@/infrastructure/repositories/forum-session-prisma.repository";
import { makeForumCategory, makeForumMember, makeForumReply, makeForumThread } from "@/tests/fakes/in-memory-forum";

const members = new ForumMemberPrismaRepository();
const sessions = new ForumSessionPrismaRepository();
const categories = new ForumCategoryPrismaRepository();
const posts = new ForumPostPrismaRepository();

const T0 = new Date("2026-10-26T12:00:00.000Z");
const later = (ms: number) => new Date(T0.getTime() + ms);

const ana = makeForumMember({ id: "ana", email: "ana@unl.edu.ec", googleSub: "sub-ana", displayName: "Ana" });
const beto = makeForumMember({ id: "beto", email: "beto@unl.edu.ec", googleSub: "sub-beto", displayName: "Beto" });

async function seed() {
  await members.create(ana);
  await members.create(beto);
  await categories.create(makeForumCategory({ id: "c1", slug: "programacion", sortOrder: 1 }));
}

describe("ForumMemberPrismaRepository (integration)", () => {
  it("creates a member and finds it by id, Google sub and email", async () => {
    expect(await members.create(ana)).toBe(true);

    expect(await members.findById("ana")).toEqual(ana);
    expect(await members.findByGoogleSub("sub-ana")).toEqual(ana);
    expect(await members.findByEmail("ana@unl.edu.ec")).toEqual(ana);
    expect(await members.findById("ghost")).toBeNull();
  });

  it("reports a taken email or Google sub instead of throwing, even for two creates at once", async () => {
    const results = await Promise.all([members.create(ana), members.create({ ...ana, id: "other" })]);

    expect(results.sort()).toEqual([false, true]);
    expect(await members.create({ ...beto, googleSub: "sub-ana" })).toBe(false);
    expect(await prisma.forumMember.count()).toBe(1);
  });

  it("records the login time", async () => {
    await members.create(ana);
    await members.recordLogin("ana", T0);

    expect((await members.findById("ana"))?.lastLoginAt).toEqual(T0);
  });
});

describe("ForumMemberPrismaRepository.list (integration)", () => {
  const suspended = makeForumMember({ id: "cris", email: "cris@unl.edu.ec", googleSub: "sub-cris", displayName: "Cristina 100%", status: "SUSPENDED", suspendedAt: T0 });

  async function seedMembers() {
    await members.create({ ...ana, createdAt: later(1000) });
    await members.create({ ...beto, createdAt: later(3000) });
    await members.create({ ...suspended, createdAt: later(2000) });
  }

  it("lists the newest account first and counts every match, whatever the page", async () => {
    await seedMembers();

    const first = await members.list({ filter: "all", search: "" }, { offset: 0, limit: 2 });

    expect(first.total).toBe(3);
    expect(first.items.map(({ member }) => member.id)).toEqual(["beto", "cris"]);
    expect((await members.list({ filter: "all", search: "" }, { offset: 2, limit: 2 })).items.map(({ member }) => member.id)).toEqual(["ana"]);
  });

  it("counts what each member wrote", async () => {
    await seedMembers();
    await categories.create(makeForumCategory({ id: "c1" }));
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana" }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "t1", authorId: "ana" }));

    expect((await members.list({ filter: "all", search: "" }, { offset: 0, limit: 10 })).items.map(({ member, postCount }) => [member.id, postCount])).toEqual([["beto", 0], ["cris", 0], ["ana", 2]]);
  });

  it("filters the suspended ones and searches the name or the email, ignoring case", async () => {
    await seedMembers();

    expect((await members.list({ filter: "suspended", search: "" }, { offset: 0, limit: 10 })).items.map(({ member }) => member.id)).toEqual(["cris"]);
    expect((await members.list({ filter: "all", search: "BETO@unl" }, { offset: 0, limit: 10 })).items.map(({ member }) => member.id)).toEqual(["beto"]);
    expect((await members.list({ filter: "all", search: "cristina" }, { offset: 0, limit: 10 })).total).toBe(1);
    expect((await members.list({ filter: "suspended", search: "ana" }, { offset: 0, limit: 10 })).total).toBe(0);
  });

  it("treats % and _ in a search as plain text", async () => {
    await seedMembers();

    expect((await members.list({ filter: "all", search: "%" }, { offset: 0, limit: 10 })).items.map(({ member }) => member.id)).toEqual(["cris"]);
    expect((await members.list({ filter: "all", search: "_" }, { offset: 0, limit: 10 })).total).toBe(0);
  });
});

describe("ForumSessionPrismaRepository (integration)", () => {
  const record = (id: string, overrides = {}) => ({ id, memberId: "ana", createdAt: T0, expiresAt: later(3_600_000), revokedAt: null, lastSeenAt: T0, userAgent: "UA", ipHash: "h", ...overrides });

  it("finds a session with its member, touches it and revokes it once", async () => {
    await members.create(ana);
    await sessions.create(record("s1"));

    expect(await sessions.findWithMember("s1")).toEqual({ session: record("s1"), member: ana });

    await sessions.touch("s1", later(1000));
    expect(await sessions.revoke("s1", later(2000))).toBe(true);
    expect(await sessions.revoke("s1", later(3000))).toBe(false);
    expect((await sessions.findWithMember("s1"))?.session).toMatchObject({ lastSeenAt: later(1000), revokedAt: later(2000) });
    expect(await sessions.findWithMember("ghost")).toBeNull();
  });

  it("shows the member's current status, so a suspension is seen on the next read", async () => {
    await members.create(ana);
    await sessions.create(record("s1"));
    await prisma.forumMember.update({ where: { id: "ana" }, data: { status: "SUSPENDED", suspendedAt: T0 } });

    expect((await sessions.findWithMember("s1"))?.member.status).toBe("SUSPENDED");
  });
});

describe("ForumCategoryPrismaRepository (integration)", () => {
  it("creates, finds by id and slug, and refuses a taken slug", async () => {
    expect(await categories.create(makeForumCategory({ id: "c1" }))).toBe(true);
    expect(await categories.create(makeForumCategory({ id: "c2" }))).toBe(false);

    expect(await categories.findById("c1")).toEqual(makeForumCategory({ id: "c1" }));
    expect((await categories.findBySlug("programacion"))?.id).toBe("c1");
    expect(await categories.findBySlug("nope")).toBeNull();
  });

  it("lists in display order with the count of visible threads, and numbers the next one after the last", async () => {
    await seed();
    await categories.create(makeForumCategory({ id: "c0", slug: "eventos", sortOrder: 0 }));
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana" }));
    await posts.create(makeForumThread({ id: "t2", categoryId: "c1", authorId: "ana", hiddenAt: T0 }));

    const list = await categories.list();

    expect(list.map((entry) => [entry.category.slug, entry.threadCount])).toEqual([
      ["eventos", 0],
      ["programacion", 1],
    ]);
    expect(await categories.nextSortOrder()).toBe(2);
  });

  it("updates a category, refuses a slug taken by another and answers not found for an unknown one", async () => {
    await categories.create(makeForumCategory({ id: "c1", slug: "uno" }));
    await categories.create(makeForumCategory({ id: "c2", slug: "dos" }));

    expect(await categories.update(makeForumCategory({ id: "c2", slug: "dos", name: "Nuevo", sortOrder: 7 }))).toBe(true);
    expect(await categories.update(makeForumCategory({ id: "c2", slug: "uno" }))).toBe(false);
    await expect(categories.update(makeForumCategory({ id: "ghost", slug: "x" }))).rejects.toThrow(NotFoundError);
    expect(await categories.findById("c2")).toMatchObject({ name: "Nuevo", sortOrder: 7 });
  });

  it("deletes an empty category and refuses one with threads, hidden ones included", async () => {
    await seed();
    await categories.create(makeForumCategory({ id: "c2", slug: "vacia" }));
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana", hiddenAt: T0 }));

    expect(await categories.delete("c2")).toBe("ok");
    expect(await categories.delete("c1")).toBe("not-empty");
    expect(await categories.delete("ghost")).toBe("not-found");
    expect(await prisma.forumCategory.count()).toBe(1);
  });
});

describe("ForumPostPrismaRepository (integration)", () => {
  it("finds a thread with the author's public name and its visible reply count, hidden ones included", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana", hiddenAt: T0 }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "t1", authorId: "beto" }));

    expect(await posts.findThread("ghost")).toBeNull();
    // The hidden thread rejects the reply, so it has none; the read still returns it for the use case to judge.
    expect(await posts.findThread("t1")).toMatchObject({ thread: { id: "t1", hiddenAt: T0 }, authorName: "Ana", replyCount: 0 });
  });

  it("lists the feed across categories, newest first, leaves hidden threads out and can narrow to the solved ones or to one category", async () => {
    await seed();
    await categories.create(makeForumCategory({ id: "c2", slug: "materias", sortOrder: 2 }));
    await posts.create(makeForumThread({ id: "open-1", categoryId: "c1", authorId: "ana", createdAt: later(1) }));
    await posts.create(makeForumThread({ id: "open-2", categoryId: "c2", authorId: "beto", createdAt: later(3) }));
    await posts.create(makeForumThread({ id: "solved-1", categoryId: "c2", authorId: "ana", createdAt: later(2) }));
    await posts.create(makeForumThread({ id: "hidden", categoryId: "c1", authorId: "ana", hiddenAt: T0, createdAt: later(9) }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "solved-1", authorId: "beto", createdAt: later(2) }));
    await prisma.forumThread.update({ where: { id: "solved-1" }, data: { bestReplyId: "r1" } });

    const VIEWER = { viewerId: "ana" };
    const page = { offset: 0, limit: 20 };
    const idsOf = async (scope: Omit<Parameters<typeof posts.listFeed>[0], "viewerId">) => (await posts.listFeed({ ...VIEWER, ...scope }, page)).items.map((row) => row.thread.id);

    expect(await posts.listFeed({ ...VIEWER, filter: "recent" }, { offset: 1, limit: 1 })).toMatchObject({ items: [{ thread: { id: "solved-1" } }], total: 3 });
    expect(await idsOf({ filter: "recent" })).toEqual(["open-2", "solved-1", "open-1"]);
    expect((await posts.listFeed({ ...VIEWER, filter: "solved" }, page)).items.map((row) => [row.thread.id, row.authorName, row.replyCount])).toEqual([["solved-1", "Ana", 1]]);
    expect(await idsOf({ filter: "recent", categoryId: "c1" })).toEqual(["open-1"]);
  });

  it("orders by «me sirvió», then by answers, and says which the viewer left", async () => {
    await seed();
    for (const [id, minute] of [["plain", 3], ["answered", 2], ["useful", 1]] as const) await posts.create(makeForumThread({ id, categoryId: "c1", authorId: "ana", createdAt: later(minute) }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "answered", authorId: "beto", createdAt: later(4) }));
    await prisma.forumReaction.create({ data: { id: "x1", memberId: "beto", threadId: "useful" } });

    const popular = (viewerId: string) => posts.listFeed({ filter: "popular", viewerId }, { offset: 0, limit: 20 });

    expect((await popular("beto")).items.map((row) => [row.thread.id, row.reactions])).toEqual([
      ["useful", { count: 1, mine: true }],
      ["answered", { count: 0, mine: false }],
      ["plain", { count: 0, mine: false }],
    ]);
    expect((await popular("ana")).items[0]!.reactions).toEqual({ count: 1, mine: false });
  });

  it("finds what nobody answered and still can be, without an author's own, and titles by any of some words", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "mine", categoryId: "c1", authorId: "ana", title: "Punteros en C", createdAt: later(5) }));
    await posts.create(makeForumThread({ id: "waiting", categoryId: "c1", authorId: "beto", title: "Bases de DATOS", createdAt: later(4) }));
    await posts.create(makeForumThread({ id: "hidden-answer", categoryId: "c1", authorId: "beto", title: "Nada", createdAt: later(3) }));
    await prisma.forumReply.create({ data: makeForumReply({ id: "h1", threadId: "hidden-answer", authorId: "ana", hiddenAt: T0 }) });
    await posts.create(makeForumThread({ id: "answered", categoryId: "c1", authorId: "beto", title: "Otra", createdAt: later(2) }));
    await posts.addReply(makeForumReply({ id: "a1", threadId: "answered", authorId: "ana", createdAt: later(6) }));
    await posts.create(makeForumThread({ id: "closed", categoryId: "c1", authorId: "beto", title: "Cerrada", lockedAt: T0, createdAt: later(1) }));

    const idsOf = async (scope: Omit<Parameters<typeof posts.listFeed>[0], "viewerId">) => (await posts.listFeed({ viewerId: "ana", ...scope }, { offset: 0, limit: 20 })).items.map((row) => row.thread.id);

    expect(await idsOf({ filter: "unanswered" })).toEqual(["mine", "waiting", "hidden-answer"]);
    expect(await idsOf({ filter: "unanswered", exceptAuthorId: "ana" })).toEqual(["waiting", "hidden-answer"]);
    expect(await idsOf({ filter: "recent", titleWords: ["punteros", "datos"] })).toEqual(["mine", "waiting"]);
    expect(await idsOf({ filter: "recent", titleWords: ["%"] })).toEqual([]);
  });

  it("searches the title, the body and the visible replies ignoring case, under every tab, and never finds hidden posts", async () => {
    await seed();
    await categories.create(makeForumCategory({ id: "c2", slug: "materias", sortOrder: 2 }));
    await posts.create(makeForumThread({ id: "title", categoryId: "c1", authorId: "ana", title: "Punteros en C", createdAt: later(4) }));
    await posts.create(makeForumThread({ id: "body", categoryId: "c2", authorId: "ana", body: "Los PUNTEROS y la memoria", createdAt: later(3) }));
    await posts.create(makeForumThread({ id: "reply", categoryId: "c2", authorId: "ana", createdAt: later(2) }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "reply", authorId: "beto", body: "Revise los punteros", createdAt: later(2) }));
    // A second matching reply must not list or count its thread twice.
    await posts.addReply(makeForumReply({ id: "r2", threadId: "reply", authorId: "beto", body: "Más punteros", createdAt: later(2) }));
    await prisma.forumThread.update({ where: { id: "reply" }, data: { bestReplyId: "r1" } });
    await posts.create(makeForumThread({ id: "hidden", categoryId: "c1", authorId: "ana", title: "punteros secreto", hiddenAt: T0 }));
    await prisma.forumReply.create({ data: makeForumReply({ id: "in-hidden", threadId: "hidden", authorId: "beto", body: "secreto" }) });
    await prisma.forumReply.create({ data: makeForumReply({ id: "hidden-reply", threadId: "title", authorId: "beto", body: "secreto", hiddenAt: T0 }) });

    const find = async (search: string, scope: { categoryId?: string; filter?: "recent" | "solved" } = {}) => {
      const { items, total } = await posts.listFeed({ filter: "recent", viewerId: "ana", ...scope, search }, { offset: 0, limit: 20 });

      return { ids: items.map((row) => row.thread.id), total };
    };

    expect(await find("punteros")).toEqual({ ids: ["title", "body", "reply"], total: 3 });
    expect(await find("PUNTEROS", { filter: "solved" })).toEqual({ ids: ["reply"], total: 1 });
    expect(await find("punteros", { categoryId: "c2" })).toEqual({ ids: ["body", "reply"], total: 2 });
    expect(await find("secreto")).toEqual({ ids: [], total: 0 });
  });

  it("takes %, _ and a backslash in a search as plain text, in threads and in replies", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "plain", categoryId: "c1", authorId: "ana", title: "Nada especial", lastActivityAt: later(3) }));
    await posts.create(makeForumThread({ id: "signs", categoryId: "c1", authorId: "ana", title: "Uso 100% de CPU en mi_programa", lastActivityAt: later(2) }));
    await posts.create(makeForumThread({ id: "path", categoryId: "c1", authorId: "ana", lastActivityAt: later(1) }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "path", authorId: "beto", body: "Está en C:\\temp", createdAt: later(1) }));

    const find = async (search: string) => (await posts.listFeed({ filter: "recent", viewerId: "ana", search }, { offset: 0, limit: 20 })).items.map((row) => row.thread.id);

    expect(await find("0%")).toEqual(["signs"]);
    expect(await find("i_p")).toEqual(["signs"]);
    expect(await find("N_da")).toEqual([]);
    expect(await find("N%l")).toEqual([]);
    expect(await find("C:\\t")).toEqual(["path"]);
  });

  it("adds a reply, moves the thread's activity and lists replies oldest first, the hidden ones too (the thread leaves a placeholder for them) but not counted", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana" }));

    expect(await posts.addReply(makeForumReply({ id: "r2", threadId: "t1", authorId: "beto", createdAt: later(2000) }))).toBe("ok");
    expect(await posts.addReply(makeForumReply({ id: "r1", threadId: "t1", authorId: "ana", createdAt: later(1000) }))).toBe("ok");
    await prisma.forumReply.create({ data: { ...makeForumReply({ id: "r3", threadId: "t1", authorId: "beto", createdAt: later(3000) }), hiddenAt: T0 } });

    expect((await posts.listReplies("t1")).map((row) => [row.reply.id, row.authorName, row.reply.hiddenAt !== null])).toEqual([
      ["r1", "Ana", false],
      ["r2", "Beto", false],
      ["r3", "Beto", true],
    ]);
    expect((await posts.findThread("t1"))?.replyCount).toBe(2);
  });

  it("refuses a reply to a locked thread, a hidden one and an unknown one, and stores nothing", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "locked", categoryId: "c1", authorId: "ana", lockedAt: T0 }));
    await posts.create(makeForumThread({ id: "hidden", categoryId: "c1", authorId: "ana", hiddenAt: T0 }));

    expect(await posts.addReply(makeForumReply({ id: "r1", threadId: "locked", authorId: "beto" }))).toBe("locked");
    expect(await posts.addReply(makeForumReply({ id: "r2", threadId: "hidden", authorId: "beto" }))).toBe("not-found");
    expect(await posts.addReply(makeForumReply({ id: "r3", threadId: "ghost", authorId: "beto" }))).toBe("not-found");
    expect(await prisma.forumReply.count()).toBe(0);
  });

  it("serialises a reply racing a lock: the reply is stored only if it won, never after the lock", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana" }));

    const [outcome] = await Promise.all([
      posts.addReply(makeForumReply({ id: "r1", threadId: "t1", authorId: "beto" })),
      prisma.forumThread.update({ where: { id: "t1" }, data: { lockedAt: T0 } }),
    ]);

    expect(await prisma.forumReply.count()).toBe(outcome === "ok" ? 1 : 0);
    expect(await posts.addReply(makeForumReply({ id: "r2", threadId: "t1", authorId: "beto" }))).toBe("locked");
  });

  it("edits a thread and a reply, stamping the edit time", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana" }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "t1", authorId: "beto" }));

    expect(await posts.updateThread("t1", { title: "Nuevo", body: "Cuerpo", at: later(5000), authorId: "ana" })).toBe("ok");
    expect(await posts.updateReply("r1", { body: "Editada", at: later(6000), authorId: "beto" })).toBe("ok");

    expect((await posts.findThread("t1"))?.thread).toMatchObject({ title: "Nuevo", body: "Cuerpo", editedAt: later(5000), updatedAt: later(5000) });
    expect(await posts.findReply("r1")).toMatchObject({ body: "Editada", editedAt: later(6000) });
    expect(await posts.findReply("ghost")).toBeNull();
  });

  it("refuses to edit when the thread is locked or hidden, the post is hidden or not the author's, and changes nothing", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "locked", categoryId: "c1", authorId: "ana", lockedAt: T0 }));
    await posts.create(makeForumThread({ id: "hidden", categoryId: "c1", authorId: "ana", hiddenAt: T0 }));
    await posts.create(makeForumThread({ id: "open", categoryId: "c1", authorId: "ana" }));
    await prisma.forumReply.create({ data: makeForumReply({ id: "in-locked", threadId: "locked", authorId: "beto" }) });
    await prisma.forumReply.create({ data: makeForumReply({ id: "in-hidden", threadId: "hidden", authorId: "beto" }) });
    await prisma.forumReply.create({ data: { ...makeForumReply({ id: "hidden-reply", threadId: "open", authorId: "beto" }), hiddenAt: T0 } });
    await prisma.forumReply.create({ data: makeForumReply({ id: "mine", threadId: "open", authorId: "beto" }) });

    const edit = { title: "X", body: "X", at: later(1000), authorId: "ana" };
    const reply = { body: "X", at: later(1000), authorId: "beto" };

    expect(await posts.updateThread("locked", edit)).toBe("locked");
    expect(await posts.updateThread("hidden", edit)).toBe("not-found");
    expect(await posts.updateThread("ghost", edit)).toBe("not-found");
    expect(await posts.updateThread("open", { ...edit, authorId: "beto" })).toBe("not-found");
    expect(await posts.updateReply("in-locked", reply)).toBe("locked");
    expect(await posts.updateReply("in-hidden", reply)).toBe("not-found");
    expect(await posts.updateReply("hidden-reply", reply)).toBe("not-found");
    expect(await posts.updateReply("ghost", reply)).toBe("not-found");
    expect(await posts.updateReply("mine", { ...reply, authorId: "ana" })).toBe("not-found");
    expect(await prisma.forumThread.count({ where: { editedAt: { not: null } } })).toBe(0);
    expect(await prisma.forumReply.count({ where: { editedAt: { not: null } } })).toBe(0);
  });

  it("clears the best answer when that reply is edited, and keeps it when another one is", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana" }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "t1", authorId: "beto" }));
    await posts.addReply(makeForumReply({ id: "r2", threadId: "t1", authorId: "ana" }));
    await prisma.forumThread.update({ where: { id: "t1" }, data: { bestReplyId: "r1" } });

    await posts.updateReply("r2", { body: "Otra", at: later(1000), authorId: "ana" });
    expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).bestReplyId).toBe("r1");

    await posts.updateReply("r1", { body: "Cambiada", at: later(2000), authorId: "beto" });
    expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).bestReplyId).toBeNull();
  });

  it("serialises a reply edit racing a lock: the edit is stored only if it won, never after the lock", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana" }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "t1", authorId: "beto" }));

    const [outcome] = await Promise.all([
      posts.updateReply("r1", { body: "Editada", at: later(1000), authorId: "beto" }),
      prisma.forumThread.update({ where: { id: "t1" }, data: { lockedAt: T0 } }),
    ]);

    expect((await prisma.forumReply.findUniqueOrThrow({ where: { id: "r1" } })).body).toBe(outcome === "ok" ? "Editada" : "Respuesta");
    expect(await posts.updateReply("r1", { body: "Tarde", at: later(2000), authorId: "beto" })).toBe("locked");
  });

  it("counts a member's threads and replies since a time", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "old", categoryId: "c1", authorId: "ana", createdAt: later(-60_000) }));
    await posts.create(makeForumThread({ id: "new", categoryId: "c1", authorId: "ana", createdAt: later(1000) }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "new", authorId: "ana", createdAt: later(2000) }));
    await posts.addReply(makeForumReply({ id: "r2", threadId: "new", authorId: "beto", createdAt: later(3000) }));

    expect(await posts.countPostsSince("ana", T0)).toBe(2);
    expect(await posts.countPostsSince("beto", T0)).toBe(1);
    expect(await posts.countPostsSince("ana", later(60_000))).toBe(0);
  });

  it("finds when a member's oldest thread or reply since a time was written", async () => {
    await seed();
    await posts.create(makeForumThread({ id: "old", categoryId: "c1", authorId: "ana", createdAt: later(-60_000) }));
    await posts.create(makeForumThread({ id: "new", categoryId: "c1", authorId: "ana", createdAt: later(2000) }));
    await posts.addReply(makeForumReply({ id: "r1", threadId: "new", authorId: "ana", createdAt: later(1000) }));
    await posts.addReply(makeForumReply({ id: "r2", threadId: "new", authorId: "beto", createdAt: later(500) }));

    expect(await posts.oldestPostSince("ana", T0)).toEqual(later(1000));
    expect(await posts.oldestPostSince("ana", later(1500))).toEqual(later(2000));
    expect(await posts.oldestPostSince("ana", later(60_000))).toBeNull();
  });
});
