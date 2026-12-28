import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/infrastructure/prisma/client";
import { ForumCategoryPrismaRepository } from "@/infrastructure/repositories/forum-category-prisma.repository";
import { ForumMemberPrismaRepository } from "@/infrastructure/repositories/forum-member-prisma.repository";
import { ForumModerationPrismaRepository } from "@/infrastructure/repositories/forum-moderation-prisma.repository";
import { ForumPostPrismaRepository } from "@/infrastructure/repositories/forum-post-prisma.repository";
import { ForumSessionPrismaRepository } from "@/infrastructure/repositories/forum-session-prisma.repository";
import { makeForumCategory, makeForumMember, makeForumReply, makeForumReport, makeForumThread } from "@/tests/fakes/in-memory-forum";

const members = new ForumMemberPrismaRepository();
const sessions = new ForumSessionPrismaRepository();
const categories = new ForumCategoryPrismaRepository();
const posts = new ForumPostPrismaRepository();
const moderation = new ForumModerationPrismaRepository();

const T0 = new Date("2026-10-27T12:00:00.000Z");
const later = (ms: number) => new Date(T0.getTime() + ms);
const stamp = (ms = 0, by: string | null = "u1") => ({ at: later(ms), by });

const ana = makeForumMember({ id: "ana", email: "ana@unl.edu.ec", googleSub: "sub-ana", displayName: "Ana" });
const beto = makeForumMember({ id: "beto", email: "beto@unl.edu.ec", googleSub: "sub-beto", displayName: "Beto" });

async function seed() {
  await members.create(ana);
  await members.create(beto);
  await categories.create(makeForumCategory({ id: "c1", slug: "programacion", sortOrder: 1 }));
  await posts.create(makeForumThread({ id: "t1", categoryId: "c1", authorId: "ana", title: "Duda de arrays", body: "Cuerpo del hilo" }));
  await posts.addReply(makeForumReply({ id: "r1", threadId: "t1", authorId: "beto", body: "Pruebe con map" }));
}

const THREAD = { kind: "thread", id: "t1" } as const;
const REPLY = { kind: "reply", id: "r1" } as const;
type Change = Parameters<typeof moderation.decideReports>[1];
const decide = (target: typeof THREAD | typeof REPLY, reportIds: string[], change: Partial<Change> = {}, when = stamp()) =>
  moderation.decideReports(target, { reportIds, hide: false, status: "RESOLVED", note: null, ...change }, when);
/** A decision that must have gone through. */
const decided = async (...input: Parameters<typeof decide>) => {
  const outcome = await decide(...input);

  if (typeof outcome === "string") throw new Error(outcome);

  return outcome;
};
const everything = async () => ({ reports: await prisma.forumReport.findMany({ orderBy: { id: "asc" } }), threads: await prisma.forumThread.findMany(), replies: await prisma.forumReply.findMany({ orderBy: { id: "asc" } }) });

const report = (overrides: Parameters<typeof makeForumReport>[0] = {}) => makeForumReport({ createdAt: T0, reporterId: "beto", threadId: "t1", ...overrides });

describe("ForumModerationPrismaRepository reports (integration)", () => {
  it("stores a report and refuses a second OPEN one from the same reporter on the same post, even two at once", async () => {
    await seed();

    const results = await Promise.all([moderation.createReport(report({ id: "p1" })), moderation.createReport(report({ id: "p2" }))]);

    expect(results.sort()).toEqual([false, true]);
    expect(await prisma.forumReport.count()).toBe(1);
    expect(await moderation.createReport(report({ id: "p3", reporterId: "ana" }))).toBe(true);
    expect(await moderation.createReport(report({ id: "p4", threadId: null, replyId: "r1" }))).toBe(true);
    expect(await moderation.createReport(report({ id: "p5", threadId: null, replyId: "r1" }))).toBe(false);
  });

  it("takes a new report once the earlier one is closed", async () => {
    await seed();
    await moderation.createReport(report({ id: "p1" }));
    await decided(THREAD, ["p1"], { status: "DISMISSED" });

    expect(await moderation.createReport(report({ id: "p2" }))).toBe(true);
  });

  it("lists the open queue oldest first and the closed ones newest closed first, with names and no email", async () => {
    await seed();
    await moderation.createReport(report({ id: "late", createdAt: later(5000) }));
    await moderation.createReport(report({ id: "early", createdAt: later(1000), threadId: null, replyId: "r1", reporterId: "ana", reason: "Ofensivo" }));
    await moderation.createReport(report({ id: "old", createdAt: later(100), threadId: null, replyId: "r1" }));
    await moderation.createReport(report({ id: "new", createdAt: later(200), reporterId: "ana" }));
    await decided(REPLY, ["old"], { status: "DISMISSED", note: "Sin motivo" }, stamp(1000));
    await decided(THREAD, ["new"], { note: "Ocultado" }, stamp(2000, null));

    const open = await moderation.listReports("open", { offset: 0, limit: 10 });
    const closed = await moderation.listReports("closed", { offset: 0, limit: 10 });

    expect(open.items.map((group) => group.reports[0]?.report.id)).toEqual(["early", "late"]);
    expect(open).toMatchObject({ total: 2 });
    expect(open.items[0]).toMatchObject({
      reports: [{ reporterName: "Ana" }],
      post: { kind: "reply", id: "r1", categoryName: "Programación", postedAt: makeForumReply().createdAt, threadId: "t1", threadTitle: "Duda de arrays", body: "Pruebe con map", authorId: "beto", authorName: "Beto", authorSuspended: false, hidden: false, locked: false },
    });
    expect(open.items[1]).toMatchObject({ reports: [{ reporterName: "Beto" }], post: { kind: "thread", id: "t1", body: "Cuerpo del hilo", authorName: "Ana" } });
    expect(closed.items.map((group) => group.reports[0]?.report.id)).toEqual(["new", "old"]);
    expect(closed.items[0]?.reports[0]?.report).toMatchObject({ status: "RESOLVED", resolvedAt: later(2000), resolvedBy: null, resolutionNote: "Ocultado" });
    expect(JSON.stringify([open, closed])).not.toContain("@unl");
    expect((await moderation.listReports("open", { offset: 1, limit: 1 })).items.map((group) => group.reports[0]?.report.id)).toEqual(["late"]);
  });

  it("reflects the post's state: hidden, locked thread and a suspended author", async () => {
    await seed();
    await moderation.createReport(report({ id: "p1", threadId: null, replyId: "r1" }));
    await moderation.setPostHidden({ kind: "reply", id: "r1" }, true, stamp());
    await moderation.setThreadLocked("t1", true, stamp());
    await moderation.setMemberSuspended("beto", true, stamp());

    const [row] = (await moderation.listReports("open", { offset: 0, limit: 10 })).items;

    expect(row?.post).toMatchObject({ hidden: true, locked: true, authorSuspended: true });
  });

  it("pages the reported posts, not their reports, and the decisions, not what each one closed", async () => {
    await seed();
    await moderation.createReport(report({ id: "a", createdAt: later(1) }));
    await moderation.createReport(report({ id: "b", createdAt: later(2), threadId: null, replyId: "r1" }));
    await moderation.createReport(report({ id: "c", createdAt: later(3), reporterId: "ana" }));

    const ids = (page: Awaited<ReturnType<typeof moderation.listReports>>) => page.items.map((group) => group.reports.map(({ report: { id } }) => id));

    expect(await moderation.listReports("open", { offset: 0, limit: 1 })).toMatchObject({ total: 2 });
    expect(ids(await moderation.listReports("open", { offset: 0, limit: 1 }))).toEqual([["a", "c"]]);
    expect(ids(await moderation.listReports("open", { offset: 1, limit: 1 }))).toEqual([["b"]]);

    await decided(THREAD, ["a", "c"], {}, stamp(10));
    await moderation.createReport(report({ id: "d", createdAt: later(20) }));
    await decided(THREAD, ["d"], { status: "DISMISSED" }, stamp(30, null));

    expect(ids(await moderation.listReports("closed", { offset: 0, limit: 10 }))).toEqual([["d"], ["a", "c"]]);
    expect(await moderation.listReports("closed", { offset: 1, limit: 1 })).toMatchObject({ total: 2, items: [{ reports: [{ report: { resolvedBy: "u1" } }, { report: { resolvedBy: "u1" } }] }] });
    expect(await moderation.listReports("open", { offset: 5, limit: 1 })).toMatchObject({ total: 1, items: [] });
  });
});

describe("ForumModerationPrismaRepository decisions (integration)", () => {
  it("closes the reports given and no other: one filed meanwhile, or about another post, stays open", async () => {
    await seed();
    await moderation.createReport(report({ id: "p1" }));
    await moderation.createReport(report({ id: "meanwhile", reporterId: "ana" }));
    await moderation.createReport(report({ id: "other", threadId: null, replyId: "r1" }));

    expect(await decide(THREAD, ["p1", "other"], { note: "Hecho" }, stamp(10))).toEqual({ at: later(10), reportIds: ["p1"], hidden: false, wasBest: false });
    expect(await prisma.forumReport.findUniqueOrThrow({ where: { id: "p1" } })).toMatchObject({ status: "RESOLVED", resolvedBy: "u1", resolvedAt: later(10), resolutionNote: "Hecho" });
    expect(await prisma.forumReport.findMany({ where: { status: "OPEN" }, select: { id: true }, orderBy: { id: "asc" } })).toEqual([{ id: "meanwhile" }, { id: "other" }]);
  });

  it("tells a report somebody closed from an unknown one, and hides nothing in either case", async () => {
    await seed();
    await moderation.createReport(report({ id: "p1" }));
    await decided(THREAD, ["p1"], { status: "DISMISSED" }, stamp(10));

    const before = await everything();

    expect(await decide(THREAD, ["p1"], { hide: true }, stamp(20, "u2"))).toBe("closed");
    expect(await decide(THREAD, ["ghost"], { hide: true })).toBe("not-found");
    expect(await everything()).toEqual(before);
  });

  it("hides and closes in one transaction: when the hiding fails the reports stay open", async () => {
    await seed();
    await moderation.createReport(report({ id: "p1" }));
    await prisma.$executeRawUnsafe(`CREATE FUNCTION refuse_hide() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused'; END $$`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER refuse_hide BEFORE UPDATE OF "hiddenAt" ON "ForumThread" FOR EACH ROW EXECUTE FUNCTION refuse_hide()`);

    try {
      await expect(decide(THREAD, ["p1"], { hide: true })).rejects.toThrow();
    } finally {
      await prisma.$executeRawUnsafe(`DROP TRIGGER refuse_hide ON "ForumThread"`);
      await prisma.$executeRawUnsafe(`DROP FUNCTION refuse_hide()`);
    }

    expect(await prisma.forumReport.findUniqueOrThrow({ where: { id: "p1" } })).toMatchObject({ status: "OPEN", resolvedAt: null });
  });

  it("lets only one of two moderators deciding at once win, and the loser hides nothing", async () => {
    await seed();

    for (let round = 0; round < 10; round += 1) {
      await prisma.forumReport.deleteMany();
      await prisma.forumThread.update({ where: { id: "t1" }, data: { hiddenAt: null, hiddenBy: null } });
      await moderation.createReport(report({ id: "p1" }));

      const [hide, keep] = await Promise.all([decide(THREAD, ["p1"], { hide: true }, stamp(1, "u1")), decide(THREAD, ["p1"], { status: "DISMISSED" }, stamp(2, "u2"))]);
      const { hiddenBy } = await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } });

      expect([hide, keep].filter((outcome) => outcome === "closed")).toHaveLength(1);
      expect(hiddenBy).toBe(hide === "closed" ? null : "u1");
    }
  });
});

describe("ForumModerationPrismaRepository undo (integration)", () => {
  /** Two reports on the best answer, hidden and resolved by u1. */
  const hideBest = async () => {
    await seed();
    await posts.setBestReply("t1", "r1");
    await moderation.createReport(report({ id: "p1", threadId: null, replyId: "r1" }));
    await moderation.createReport(report({ id: "p2", threadId: null, replyId: "r1", reporterId: "ana" }));

    return decided(REPLY, ["p1", "p2"], { hide: true, note: "Spam" }, stamp(10));
  };

  it("puts the reports, the post and the best answer back", async () => {
    const decision = await hideBest();

    expect(decision).toMatchObject({ hidden: true, wasBest: true });
    expect((await moderation.undoDecision(REPLY, decision, "u1"))?.sort()).toEqual(["p1", "p2"]);
    expect(await prisma.forumReport.findMany({ select: { status: true, resolvedAt: true, resolvedBy: true, resolutionNote: true } })).toEqual(Array(2).fill({ status: "OPEN", resolvedAt: null, resolvedBy: null, resolutionNote: null }));
    expect(await prisma.forumReply.findUniqueOrThrow({ where: { id: "r1" } })).toMatchObject({ hiddenAt: null, hiddenBy: null });
    expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).bestReplyId).toBe("r1");
  });

  it("shows a thread again, and undoes what an emergency session decided", async () => {
    await seed();
    await moderation.createReport(report({ id: "p1" }));

    const decision = await decided(THREAD, ["p1"], { hide: true }, stamp(10, null));

    expect(await moderation.undoDecision(THREAD, decision, "u1")).toBeNull();
    expect(await moderation.undoDecision(THREAD, decision, null)).toEqual(["p1"]);
    expect(await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).toMatchObject({ hiddenAt: null });
  });

  it("keeps the best answer chosen since", async () => {
    const decision = await hideBest();

    await posts.addReply(makeForumReply({ id: "r2", threadId: "t1", authorId: "ana" }));
    await posts.setBestReply("t1", "r2");

    expect(await moderation.undoDecision(REPLY, decision, "u1")).not.toBeNull();
    expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).bestReplyId).toBe("r2");
  });

  it("leaves closed the report of who reported again, and reopens the others", async () => {
    const decision = await hideBest();

    await moderation.createReport(report({ id: "again", threadId: null, replyId: "r1" }));

    expect(await moderation.undoDecision(REPLY, decision, "u1")).toEqual(["p2"]);
    expect(await prisma.forumReport.findUniqueOrThrow({ where: { id: "p1" } })).toMatchObject({ status: "RESOLVED", resolvedBy: "u1" });
  });

  it("copes with a report that arrives while it is undoing", async () => {
    const decision = await hideBest();
    let undoing: Promise<string[] | null> = Promise.resolve(null);

    // The new report is stored but not committed when the undo reads the queue: the unique index makes the undo wait, then refuses it.
    await prisma.$transaction(async (tx) => {
      await tx.forumReport.create({ data: report({ id: "again", threadId: null, replyId: "r1" }) });
      undoing = moderation.undoDecision(REPLY, decision, "u1");
      await new Promise((resolve) => setTimeout(resolve, 300));
    });

    expect(await undoing).toEqual(["p2"]);
    expect((await prisma.forumReply.findUniqueOrThrow({ where: { id: "r1" } })).hiddenAt).toBeNull();
  });

  it("changes nothing when the decision is another person's, or somebody hid the post again since", async () => {
    const decision = await hideBest();
    const refused = async (by: string) => {
      const before = await everything();

      expect(await moderation.undoDecision(REPLY, decision, by)).toBeNull();
      expect(await everything()).toEqual(before);
    };

    await refused("u2");
    await moderation.setPostHidden(REPLY, false, stamp(20, "u2"));
    await refused("u1");
    await moderation.setPostHidden(REPLY, true, stamp(30, "u1"));
    await refused("u1");
  });

  it("keeps the post hidden once somebody else decided to hide it too", async () => {
    const decision = await hideBest();

    // Filed before the hiding and still open: the other moderator finds the post hidden already, and their decision leaves no stamp on it.
    await moderation.createReport(report({ id: "p3", threadId: null, replyId: "r1" }));
    expect(await decided(REPLY, ["p3"], { hide: true }, stamp(20, "u2"))).toMatchObject({ hidden: false });
    const before = await everything();

    expect(await moderation.undoDecision(REPLY, decision, "u1")).toBeNull();
    expect(await everything()).toEqual(before);
  });

  it("never leaves the post visible when somebody decides to hide it while the first hiding is being undone", async () => {
    await seed();

    for (let round = 0; round < 10; round += 1) {
      const [first, second] = [`a${round}`, `b${round}`];

      await moderation.createReport(report({ id: first }));
      const decision = await decided(THREAD, [first], { hide: true }, stamp(round * 10 + 1));
      await moderation.createReport(report({ id: second, reporterId: "ana" }));
      await Promise.all([moderation.undoDecision(THREAD, decision, "u1"), decided(THREAD, [second], { hide: true }, stamp(round * 10 + 2, "u2"))]);

      expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).hiddenAt, `round ${round}`).not.toBeNull();
      await moderation.setPostHidden(THREAD, false, stamp());
      await prisma.forumReport.deleteMany();
    }
  });

  it("goes through once, even twice at once", async () => {
    const decision = await hideBest();
    const outcomes = await Promise.all([moderation.undoDecision(REPLY, decision, "u1"), moderation.undoDecision(REPLY, decision, "u1")]);

    expect(outcomes.filter((outcome) => outcome === null)).toHaveLength(1);
    expect(await moderation.undoDecision(REPLY, decision, "u1")).toBeNull();
  });

  it("opens a thread only while the lock is the one to undo", async () => {
    await seed();
    await moderation.setThreadLocked("t1", true, stamp(10));

    expect(await moderation.undoThreadLock("t1", stamp(10, "u2"))).toBe(false);
    expect(await moderation.undoThreadLock("t1", stamp(11))).toBe(false);
    expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).lockedAt).toEqual(later(10));
    expect(await moderation.undoThreadLock("t1", stamp(10))).toBe(true);
    expect(await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).toMatchObject({ lockedAt: null, lockedBy: null });
  });

  it("reactivates an account only while the suspension is the one to undo, and its sessions stay closed", async () => {
    await seed();
    await sessions.create({ id: "s1", memberId: "ana", createdAt: T0, expiresAt: later(3_600_000), revokedAt: null, lastSeenAt: T0, userAgent: null, ipHash: null });
    await moderation.setMemberSuspended("ana", true, stamp(10));

    expect(await moderation.undoMemberSuspension("ana", stamp(10, "u2"))).toBe(false);
    expect(await moderation.undoMemberSuspension("ana", stamp(11))).toBe(false);
    expect(await moderation.undoMemberSuspension("ana", stamp(10))).toBe(true);
    expect(await prisma.forumMember.findUniqueOrThrow({ where: { id: "ana" } })).toMatchObject({ status: "ACTIVE", suspendedAt: null, suspendedBy: null });
    expect((await prisma.forumSession.findUniqueOrThrow({ where: { id: "s1" } })).revokedAt).toEqual(later(10));
  });
});

describe("ForumModerationPrismaRepository hide and lock (integration)", () => {
  it("hides and unhides a thread, keeping the first time and the moderator, and answers not-found for an unknown one", async () => {
    await seed();

    expect(await moderation.setPostHidden({ kind: "thread", id: "t1" }, true, stamp(0, "u1"))).toBe("changed");
    expect(await moderation.setPostHidden({ kind: "thread", id: "t1" }, true, stamp(5000, "u2"))).toBe("unchanged");
    expect(await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).toMatchObject({ hiddenAt: later(0), hiddenBy: "u1" });
    expect((await categories.list())[0]?.threadCount).toBe(0);

    expect(await moderation.setPostHidden({ kind: "thread", id: "t1" }, false, stamp())).toBe("changed");
    expect(await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).toMatchObject({ hiddenAt: null, hiddenBy: null });
    expect(await moderation.setPostHidden({ kind: "thread", id: "ghost" }, true, stamp())).toBe("not-found");
    expect(await moderation.setPostHidden({ kind: "thread", id: "ghost" }, false, stamp())).toBe("not-found");
  });

  it("hides a reply from the thread and clears it as the best answer; hiding another reply leaves the mark", async () => {
    await seed();
    await posts.addReply(makeForumReply({ id: "r2", threadId: "t1", authorId: "ana", createdAt: later(1000) }));
    await prisma.forumThread.update({ where: { id: "t1" }, data: { bestReplyId: "r1" } });

    expect(await moderation.setPostHidden({ kind: "reply", id: "r2" }, true, stamp(0, null))).toBe("changed");
    expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).bestReplyId).toBe("r1");
    expect(await prisma.forumReply.findUniqueOrThrow({ where: { id: "r2" } })).toMatchObject({ hiddenAt: later(0), hiddenBy: null });

    expect(await moderation.setPostHidden({ kind: "reply", id: "r1" }, true, stamp(0, "u1"))).toBe("changed");
    expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).bestReplyId).toBeNull();
    // Hidden replies are listed (the thread shows a placeholder for them), marked by `hiddenAt`.
    expect((await posts.listReplies("t1")).map((row) => [row.reply.id, row.reply.hiddenAt !== null])).toEqual([
      ["r1", true],
      ["r2", true],
    ]);

    expect(await moderation.setPostHidden({ kind: "reply", id: "r1" }, false, stamp())).toBe("changed");
    expect((await posts.listReplies("t1")).map((row) => [row.reply.id, row.reply.hiddenAt !== null])).toEqual([
      ["r1", false],
      ["r2", true],
    ]);
    expect(await moderation.setPostHidden({ kind: "reply", id: "ghost" }, true, stamp())).toBe("not-found");
  });

  it("locks and unlocks a thread: a lock refuses replies, and the first lock time stays", async () => {
    await seed();

    expect(await moderation.setThreadLocked("t1", true, stamp(0, "u1"))).toBe("changed");
    expect(await moderation.setThreadLocked("t1", true, stamp(9000, "u2"))).toBe("unchanged");
    expect(await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).toMatchObject({ lockedAt: later(0), lockedBy: "u1" });
    expect(await posts.addReply(makeForumReply({ id: "r9", threadId: "t1", authorId: "ana" }))).toBe("locked");

    expect(await moderation.setThreadLocked("t1", false, stamp())).toBe("changed");
    expect(await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).toMatchObject({ lockedAt: null, lockedBy: null });
    expect(await posts.addReply(makeForumReply({ id: "r9", threadId: "t1", authorId: "ana" }))).toBe("ok");
    expect(await moderation.setThreadLocked("ghost", true, stamp())).toBe("not-found");
    expect(await moderation.setThreadLocked("ghost", false, stamp())).toBe("not-found");
  });
});

describe("ForumModerationPrismaRepository no-op steps (integration)", () => {
  it("tells a step that changed nothing from one that did, for hide, lock and suspension", async () => {
    await seed();

    expect(await moderation.setPostHidden({ kind: "thread", id: "t1" }, false, stamp())).toBe("unchanged");
    expect(await moderation.setPostHidden({ kind: "reply", id: "r1" }, false, stamp())).toBe("unchanged");
    expect(await moderation.setThreadLocked("t1", false, stamp())).toBe("unchanged");
    expect(await moderation.setMemberSuspended("ana", false, stamp())).toBe("unchanged");

    expect(await moderation.setPostHidden({ kind: "reply", id: "r1" }, true, stamp())).toBe("changed");
    expect(await moderation.setPostHidden({ kind: "reply", id: "r1" }, true, stamp())).toBe("unchanged");
    expect(await moderation.setMemberSuspended("ana", true, stamp())).toBe("changed");
    expect(await moderation.setMemberSuspended("ana", true, stamp())).toBe("unchanged");
  });
});

describe("reply edit against a moderator hide (integration)", () => {
  const edit = (body = "Texto corregido") => posts.updateReply("r1", { body, at: later(10), authorId: "beto" });

  it("does not deadlock with a hide that has taken the reply and is about to clear the best answer", async () => {
    await seed();
    await posts.setBestReply("t1", "r1");
    let racing: Promise<unknown> = Promise.resolve();

    // The hide's own order: the reply first, then the thread's best-answer mark. An edit that took the
    // thread first would wait for the reply while the hide waits for the thread: a deadlock.
    await prisma.$transaction(async (tx) => {
      await tx.forumReply.update({ where: { id: "r1" }, data: { hiddenAt: T0, hiddenBy: "u1" } });
      racing = edit().then(
        (outcome) => outcome,
        (error: unknown) => error,
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      await tx.forumThread.updateMany({ where: { bestReplyId: "r1" }, data: { bestReplyId: null } });
    });

    expect(await racing).toBe("not-found");
    expect((await prisma.forumReply.findUniqueOrThrow({ where: { id: "r1" } })).body).toBe("Pruebe con map");
  });

  it("settles every round of edits racing hides of the best answer, with no deadlock error", async () => {
    await seed();

    for (let round = 0; round < 15; round += 1) {
      await prisma.forumReply.update({ where: { id: "r1" }, data: { hiddenAt: null, hiddenBy: null } });
      await posts.setBestReply("t1", "r1");

      const outcomes = await Promise.all([edit(`Texto ${round}`), moderation.setPostHidden({ kind: "reply", id: "r1" }, true, stamp())]);

      expect(["ok", "not-found"]).toContain(outcomes[0]);
      expect((await prisma.forumThread.findUniqueOrThrow({ where: { id: "t1" } })).bestReplyId).toBeNull();
    }
  });
});

describe("ForumModerationPrismaRepository suspension (integration)", () => {
  const session = (id: string, memberId: string) => ({ id, memberId, createdAt: T0, expiresAt: later(3_600_000), revokedAt: null, lastSeenAt: T0, userAgent: null, ipHash: null });

  it("suspends a member and revokes their live sessions in the same step, and only theirs", async () => {
    await seed();
    await sessions.create(session("s1", "ana"));
    await sessions.create(session("s2", "ana"));
    await sessions.create(session("s3", "beto"));
    await sessions.revoke("s2", later(-1000));

    expect(await moderation.setMemberSuspended("ana", true, stamp(0, "u1"))).toBe("changed");

    expect(await prisma.forumMember.findUniqueOrThrow({ where: { id: "ana" } })).toMatchObject({ status: "SUSPENDED", suspendedAt: later(0), suspendedBy: "u1" });
    expect((await prisma.forumSession.findMany({ orderBy: { id: "asc" } })).map((row) => [row.id, row.revokedAt])).toEqual([
      ["s1", later(0)],
      ["s2", later(-1000)],
      ["s3", null],
    ]);
    expect((await sessions.findWithMember("s1"))?.member.status).toBe("SUSPENDED");
  });

  it("keeps the first suspension, reactivates without bringing the sessions back, and answers not-found for an unknown member", async () => {
    await seed();
    await sessions.create(session("s1", "ana"));

    await moderation.setMemberSuspended("ana", true, stamp(0, "u1"));
    await moderation.setMemberSuspended("ana", true, stamp(9000, "u2"));
    expect(await prisma.forumMember.findUniqueOrThrow({ where: { id: "ana" } })).toMatchObject({ suspendedAt: later(0), suspendedBy: "u1" });

    expect(await moderation.setMemberSuspended("ana", false, stamp())).toBe("changed");
    expect(await prisma.forumMember.findUniqueOrThrow({ where: { id: "ana" } })).toMatchObject({ status: "ACTIVE", suspendedAt: null, suspendedBy: null });
    expect((await prisma.forumSession.findUniqueOrThrow({ where: { id: "s1" } })).revokedAt).toEqual(later(0));
    expect(await moderation.setMemberSuspended("ghost", true, stamp())).toBe("not-found");
    expect(await moderation.setMemberSuspended("ghost", false, stamp())).toBe("not-found");
  });
});
