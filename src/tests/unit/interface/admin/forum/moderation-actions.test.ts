import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock, revalidatePathMock } = vi.hoisted(() => ({ cookiesMock: vi.fn(), revalidatePathMock: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: cookiesMock }));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));

import { SESSION_EXPIRED_MESSAGE } from "@/interface/admin/action-result";
import * as actions from "@/interface/admin/forum/moderation-actions";
import { getAdminForumReports } from "@/interface/admin/forum/forum-moderation-read";
import { FORUM_COOKIE_NAME } from "@/infrastructure/forum/forum-session-jwt";
import { makeForumMember, makeForumReply, makeForumReport, makeForumThread } from "@/tests/fakes/in-memory-forum";
import { cookieJar, registerPolicyCases } from "@/tests/support/action-policy";
import { signInAs, testAuth } from "@/tests/support/test-auth";
import { signInToForumAs, testForum } from "@/tests/support/test-forum";

const THREAD = { kind: "thread", id: "t1" } as const;
const REPLY = { kind: "reply", id: "r1" } as const;
const STAMPED = { success: true, at: expect.any(Date) };
const ACTIONS_PATH = "src/interface/admin/forum/moderation-actions.ts";

// Fresh state on every call: the policy suite runs one action more than once in a test.
function world() {
  testForum.members.members.set("m1", makeForumMember({ id: "m1", email: "ana@unl.edu.ec", googleSub: "s1", displayName: "Ana" }));
  testForum.members.members.set("m2", makeForumMember({ id: "m2", email: "beto@unl.edu.ec", googleSub: "s2", displayName: "Beto" }));
  testForum.store.threads.set("t1", makeForumThread({ id: "t1", authorId: "m1" }));
  testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "m2" }));
  testForum.store.reports.set("p1", makeForumReport({ id: "p1", reporterId: "m2", threadId: "t1" }));
}

describe("forum moderation server actions", () => {
  describe("role matrix and audit", () => {
    registerPolicyCases({
      actionsPath: ACTIONS_PATH,
      actionCalls: {
        setForumThreadHidden: async () => (world(), actions.setForumThreadHidden("t1", true)),
        setForumReplyHidden: async () => (world(), actions.setForumReplyHidden("r1", true)),
        setForumThreadLocked: async () => (world(), actions.setForumThreadLocked("t1", true)),
        setForumMemberSuspended: async () => (world(), actions.setForumMemberSuspended("m1", true)),
        // Without `decision`: it carries the time, which differs from one call to the next.
        decideForumReports: async () => {
          world();
          const { success, error } = await actions.decideForumReports(THREAD, ["p1"], "solve", "Ocultado");
          return { success, error };
        },
        undoForumDecision: async () => {
          world();
          const { decision } = await actions.decideForumReports(THREAD, ["p1"], "hide");
          testAuth.audit.entries.length = 0;
          return actions.undoForumDecision(THREAD, decision!);
        },
        undoForumThreadLock: async () => {
          world();
          const { at } = await actions.setForumThreadLocked("t1", true);
          testAuth.audit.entries.length = 0;
          return actions.undoForumThreadLock("t1", at!);
        },
        undoForumMemberSuspension: async () => {
          world();
          const { at } = await actions.setForumMemberSuspended("m1", true);
          testAuth.audit.entries.length = 0;
          return actions.undoForumMemberSuspension("m1", at!);
        },
      },
      cookiesMock,
      untouchedMocks: [revalidatePathMock],
    });
  });

  describe("behaviour", () => {
    beforeEach(async () => {
      vi.clearAllMocks();
      vi.stubEnv("ADMIN_SECRET", "test-secret-test-secret-test-secret-1234");
      vi.stubEnv("FORUM_SESSION_SECRET", "forum-secret-forum-secret-forum-secret-1234");
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      world();
      cookieJar(cookiesMock, await signInAs("EDITOR"));
    });

    const audit = () => [...testAuth.audit.entries].reverse().map((entry) => [entry.action, entry.entityType, entry.entityId]);

    it("hides and shows a thread, audits each step and refreshes the queue", async () => {
      expect(await actions.setForumThreadHidden("t1", true)).toEqual({ success: true });
      expect(testForum.store.threads.get("t1")?.hiddenAt).not.toBeNull();
      expect(await actions.setForumThreadHidden("t1", false)).toEqual({ success: true });
      expect(testForum.store.threads.get("t1")?.hiddenAt).toBeNull();

      expect(audit()).toEqual([
        ["forum.thread.hide", "forum_thread", "t1"],
        ["forum.thread.unhide", "forum_thread", "t1"],
      ]);
      expect(revalidatePathMock).toHaveBeenCalledWith("/admin/foro/reportes");
    });

    it("hides and shows a reply, clearing it as the best answer", async () => {
      testForum.store.threads.set("t1", makeForumThread({ id: "t1", authorId: "m1", bestReplyId: "r1" }));

      expect(await actions.setForumReplyHidden("r1", true)).toEqual({ success: true });
      expect(testForum.store.threads.get("t1")?.bestReplyId).toBeNull();
      expect(await actions.setForumReplyHidden("r1", false)).toEqual({ success: true });

      expect(audit()).toEqual([
        ["forum.reply.hide", "forum_reply", "r1"],
        ["forum.reply.unhide", "forum_reply", "r1"],
      ]);
    });

    it("locks and unlocks a thread", async () => {
      expect(await actions.setForumThreadLocked("t1", true)).toEqual(STAMPED);
      expect(testForum.store.threads.get("t1")?.lockedAt).not.toBeNull();
      expect(await actions.setForumThreadLocked("t1", false)).toEqual({ success: true });
      expect(testForum.store.threads.get("t1")?.lockedAt).toBeNull();

      expect(audit()).toEqual([
        ["forum.thread.lock", "forum_thread", "t1"],
        ["forum.thread.unlock", "forum_thread", "t1"],
      ]);
    });

    it("suspends a member, revokes their forum sessions, and reactivates them", async () => {
      const { sessionId } = await signInToForumAs({ id: "m1" });

      expect(await actions.setForumMemberSuspended("m1", true)).toEqual(STAMPED);
      expect(testForum.members.members.get("m1")?.status).toBe("SUSPENDED");
      expect(testForum.sessions.sessions.get(sessionId)?.revokedAt).not.toBeNull();

      expect(await actions.setForumMemberSuspended("m1", false)).toEqual({ success: true });
      expect(testForum.members.members.get("m1")?.status).toBe("ACTIVE");
      expect(audit()).toEqual([
        ["forum.member.suspend", "forum_member", "m1"],
        ["forum.member.reactivate", "forum_member", "m1"],
      ]);
    });

    it("refreshes the members list as well as the report queue after a suspension or a reactivation", async () => {
      await actions.setForumMemberSuspended("m1", true);
      await actions.setForumMemberSuspended("m1", false);

      expect(revalidatePathMock).toHaveBeenCalledWith("/admin/foro/reportes");
      expect(revalidatePathMock).toHaveBeenCalledWith("/admin/foro/miembros");
      expect(revalidatePathMock).toHaveBeenCalledTimes(4);
    });

    it("answers 'unchanged' and writes no audit entry when the target is already in the wanted state", async () => {
      const unchanged = { success: true, unchanged: true };

      expect(await actions.setForumThreadHidden("t1", false)).toEqual(unchanged);
      expect(await actions.setForumReplyHidden("r1", false)).toEqual(unchanged);
      expect(await actions.setForumThreadLocked("t1", false)).toEqual(unchanged);
      expect(await actions.setForumMemberSuspended("m1", false)).toEqual(unchanged);
      expect(testAuth.audit.entries).toEqual([]);

      expect(await actions.setForumThreadHidden("t1", true)).toEqual({ success: true });
      expect(await actions.setForumThreadHidden("t1", true)).toEqual(unchanged);
      expect(await actions.setForumThreadLocked("t1", true)).toEqual(STAMPED);
      expect(await actions.setForumThreadLocked("t1", true)).toEqual(unchanged);
      expect(await actions.setForumMemberSuspended("m1", true)).toEqual(STAMPED);
      expect(await actions.setForumMemberSuspended("m1", true)).toEqual(unchanged);
      expect(audit()).toEqual([
        ["forum.thread.hide", "forum_thread", "t1"],
        ["forum.thread.lock", "forum_thread", "t1"],
        ["forum.member.suspend", "forum_member", "m1"],
      ]);
      // The page still refreshes, so a moderator who lost the race sees the real state.
      expect(revalidatePathMock).toHaveBeenCalledTimes(13);
    });

    it("closes the reports shown with the moderator's id, audits each one, and refuses a second decision", async () => {
      testForum.store.reports.set("p2", makeForumReport({ id: "p2", reporterId: "m1", threadId: "t1" }));
      testForum.store.reports.set("later", makeForumReport({ id: "later", reporterId: "m3", threadId: "t1" }));

      expect(await actions.decideForumReports(THREAD, ["p1", "p2"], "solve", " Hablado ")).toEqual({ success: true, decision: { at: expect.any(Date), reportIds: ["p1", "p2"], hidden: false, wasBest: false } });
      expect(testForum.store.reports.get("p2")).toMatchObject({ status: "RESOLVED", resolvedBy: "test-editor", resolutionNote: "Hablado" });
      expect(testForum.store.reports.get("later")?.status).toBe("OPEN");
      expect(await actions.decideForumReports(THREAD, ["p1", "p2"], "keep")).toEqual({ error: "Otra persona ya cerró este reporte." });
      expect(await actions.decideForumReports(THREAD, ["later"], "keep")).toMatchObject({ success: true });
      expect(audit()).toEqual([
        ["forum.report.resolve", "forum_report", "p1"],
        ["forum.report.resolve", "forum_report", "p2"],
        ["forum.report.dismiss", "forum_report", "later"],
      ]);
      expect(revalidatePathMock).toHaveBeenCalledTimes(2);
    });

    it("hides the post with the same decision, and audits the hiding only when it did it", async () => {
      testForum.store.reports.set("p2", makeForumReport({ id: "p2", reporterId: "m1", threadId: null, replyId: "r1" }));
      testForum.store.threads.set("t1", makeForumThread({ id: "t1", authorId: "m1", hiddenAt: new Date(0) }));

      expect(await actions.decideForumReports(REPLY, ["p2"], "hide")).toMatchObject({ success: true, decision: { hidden: true } });
      expect(await actions.decideForumReports(THREAD, ["p1"], "hide")).toMatchObject({ success: true, decision: { hidden: false } });
      expect(audit()).toEqual([
        ["forum.reply.hide", "forum_reply", "r1"],
        ["forum.report.resolve", "forum_report", "p2"],
        ["forum.report.resolve", "forum_report", "p1"],
      ]);
    });

    it("undoes a decision with new entries, and keeps the ones it wrote", async () => {
      const { decision } = await actions.decideForumReports(THREAD, ["p1"], "hide");

      expect(await actions.undoForumDecision(THREAD, decision!)).toEqual({ success: true });
      expect(testForum.store.reports.get("p1")?.status).toBe("OPEN");
      expect(testForum.store.threads.get("t1")?.hiddenAt).toBeNull();
      expect(audit()).toEqual([
        ["forum.thread.hide", "forum_thread", "t1"],
        ["forum.report.resolve", "forum_report", "p1"],
        ["forum.thread.unhide", "forum_thread", "t1"],
        ["forum.report.reopen", "forum_report", "p1"],
      ]);
      expect(testAuth.audit.entries.map((entry) => entry.summary)).toContain("Hilo del foro visible de nuevo: se deshizo la decisión");
    });

    it("gives the best answer back, and only to the reply that had it: the page cannot claim it", async () => {
      testForum.store.reports.set("p2", makeForumReport({ id: "p2", reporterId: "m1", threadId: null, replyId: "r1" }));
      const best = () => testForum.store.threads.get("t1")?.bestReplyId;

      const plain = (await actions.decideForumReports(REPLY, ["p2"], "hide")).decision!;
      expect(await actions.undoForumDecision(REPLY, { ...plain, wasBest: true })).toEqual({ success: true });
      expect(best()).toBeNull();

      testForum.store.threads.set("t1", { ...testForum.store.threads.get("t1")!, bestReplyId: "r1" });
      const marked = (await actions.decideForumReports(REPLY, ["p2"], "hide")).decision!;
      expect(best()).toBeNull();
      expect(await actions.undoForumDecision(REPLY, marked)).toEqual({ success: true });
      expect(best()).toBe("r1");
    });

    it("undoes a lock and a suspension", async () => {
      const lock = await actions.setForumThreadLocked("t1", true);
      const suspension = await actions.setForumMemberSuspended("m1", true);

      expect(await actions.undoForumThreadLock("t1", lock.at!)).toEqual({ success: true });
      expect(await actions.undoForumMemberSuspension("m1", suspension.at!)).toEqual({ success: true });
      expect(testForum.store.threads.get("t1")?.lockedAt).toBeNull();
      expect(testForum.members.members.get("m1")?.status).toBe("ACTIVE");
      expect(audit().slice(2)).toEqual([
        ["forum.thread.unlock", "forum_thread", "t1"],
        ["forum.member.reactivate", "forum_member", "m1"],
      ]);
      expect(revalidatePathMock).toHaveBeenLastCalledWith("/admin/foro/miembros");
    });

    it("does not undo what another person decided: it says so, changes nothing and audits nothing", async () => {
      const { decision } = await actions.decideForumReports(THREAD, ["p1"], "hide");
      const lock = await actions.setForumThreadLocked("t1", true);
      const suspension = await actions.setForumMemberSuspended("m1", true);
      const written = testAuth.audit.entries.length;
      const conflict = { error: "Ya cambió desde entonces. No se deshizo nada." };

      cookieJar(cookiesMock, await signInAs("ADMIN"));

      expect(await actions.undoForumDecision(THREAD, decision!)).toEqual(conflict);
      expect(await actions.undoForumThreadLock("t1", lock.at!)).toEqual(conflict);
      expect(await actions.undoForumMemberSuspension("m1", suspension.at!)).toEqual(conflict);
      expect(testForum.store.threads.get("t1")).toMatchObject({ hiddenAt: decision!.at, lockedAt: lock.at });
      expect(testForum.store.reports.get("p1")?.status).toBe("RESOLVED");
      expect(testForum.members.members.get("m1")?.status).toBe("SUSPENDED");
      expect(testAuth.audit.entries).toHaveLength(written);
    });

    it("refuses input that is not a decision", async () => {
      const bad = [
        () => actions.decideForumReports({ kind: "thread", id: { not: "" } } as never, ["p1"], "hide"),
        () => actions.decideForumReports(THREAD, [], "hide"),
        () => actions.decideForumReports(THREAD, ["p1"], "erase" as never),
        () => actions.undoForumDecision(THREAD, { at: "ayer", reportIds: ["p1"], hidden: true, wasBest: false } as never),
        () => actions.setForumThreadHidden({ not: "" } as never, true),
        () => actions.setForumReplyHidden({ not: "" } as never, true),
        () => actions.setForumThreadLocked({ not: "" } as never, true),
        () => actions.setForumMemberSuspended({ not: "" } as never, true),
        () => actions.undoForumThreadLock("t1", { not: null } as never),
        () => actions.undoForumMemberSuspension({ not: "" } as never, new Date()),
      ];

      for (const call of bad) expect(await call()).toMatchObject({ fieldErrors: expect.any(Object) });
      expect(testForum.store.reports.get("p1")?.status).toBe("OPEN");
      expect(testAuth.audit.entries).toEqual([]);
    });

    it("says in Spanish what is wrong, and stores and audits nothing", async () => {
      expect(await actions.decideForumReports(THREAD, ["p1"], "keep", "x".repeat(501))).toEqual({ fieldErrors: { note: "La nota admite hasta 500 caracteres." } });
      expect(testForum.store.reports.get("p1")?.status).toBe("OPEN");

      for (const result of [
        await actions.setForumThreadHidden("ghost", true),
        await actions.setForumReplyHidden("ghost", true),
        await actions.setForumThreadLocked("ghost", true),
        await actions.setForumMemberSuspended("ghost", true),
        await actions.decideForumReports(THREAD, ["ghost"], "hide"),
      ]) {
        expect(result).toEqual({ error: expect.stringMatching(/^No se encontr/) });
      }

      expect(testAuth.audit.entries).toEqual([]);
      expect(revalidatePathMock).not.toHaveBeenCalled();
    });

    it("keeps emails, post bodies and reasons out of the audit entries", async () => {
      await actions.setForumMemberSuspended("m1", true);
      await actions.setForumThreadHidden("t1", true);
      await actions.decideForumReports(THREAD, ["p1"], "solve", "Nota privada");

      const text = JSON.stringify(testAuth.audit.entries);

      expect(text).not.toContain("@");
      expect(text).not.toContain("Nota privada");
      expect(text).not.toContain("Cuerpo");
    });
  });

  describe("who may moderate", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.stubEnv("ADMIN_SECRET", "test-secret-test-secret-test-secret-1234");
      vi.stubEnv("FORUM_SESSION_SECRET", "forum-secret-forum-secret-forum-secret-1234");
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      world();
    });

    const everyAction = () => [
      actions.setForumThreadHidden("t1", true),
      actions.setForumReplyHidden("r1", true),
      actions.setForumThreadLocked("t1", true),
      actions.setForumMemberSuspended("m1", true),
      actions.decideForumReports(THREAD, ["p1"], "hide"),
      actions.undoForumDecision(THREAD, { at: new Date(), reportIds: ["p1"], hidden: true, wasBest: false }),
      actions.undoForumThreadLock("t1", new Date()),
      actions.undoForumMemberSuspension("m1", new Date()),
    ];

    const untouched = () => {
      expect(testForum.store.threads.get("t1")).toMatchObject({ hiddenAt: null, lockedAt: null });
      expect(testForum.store.replies.get("r1")?.hiddenAt).toBeNull();
      expect(testForum.members.members.get("m1")?.status).toBe("ACTIVE");
      expect(testForum.store.reports.get("p1")?.status).toBe("OPEN");
      expect(testAuth.audit.entries).toEqual([]);
      expect(revalidatePathMock).not.toHaveBeenCalled();
    };

    it("refuses a visitor without a session: every action says the session expired and nothing is stored", async () => {
      cookieJar(cookiesMock, undefined);

      expect(await Promise.all(everyAction())).toEqual(Array(8).fill({ error: SESSION_EXPIRED_MESSAGE }));
      untouched();
    });

    it("refuses a forum member, even one holding a valid forum session: the cookie is not an admin session", async () => {
      const { cookie } = await signInToForumAs({ id: "m2" });
      cookiesMock.mockResolvedValue({ get: (name: string) => (name === FORUM_COOKIE_NAME ? { name, value: cookie } : undefined) });

      expect(await Promise.all(everyAction())).toEqual(Array(8).fill({ error: SESSION_EXPIRED_MESSAGE }));
      untouched();
    });

    it("names who decided: a user, an emergency session or an account that is gone", async () => {
      const at = (minute: number) => new Date(2026, 9, 1, 0, minute);

      cookieJar(cookiesMock, await signInAs("EDITOR"));
      for (const [index, by] of ["test-editor", null, "ghost"].entries()) {
        testForum.store.reports.set(`d${index}`, makeForumReport({ id: `d${index}`, reporterId: "m2", threadId: "t1", status: "DISMISSED", resolvedAt: at(index), resolvedBy: by }));
      }

      const page = await getAdminForumReports({ status: "closed", page: 1 });

      expect(page.items.map((item) => item.decision?.by)).toEqual(["Usuario eliminado", "Acceso de emergencia", "Test EDITOR"]);
      expect(JSON.stringify(page)).not.toMatch(/@|test-editor/);
    });

    it("lists the queue for an editor and an admin, and sends a visitor to the login", async () => {
      cookieJar(cookiesMock, await signInAs("EDITOR"));
      expect((await getAdminForumReports({ status: "open", page: 1 })).items.map((item) => item.reports[0]?.id)).toEqual(["p1"]);
      cookieJar(cookiesMock, await signInAs("ADMIN"));
      expect((await getAdminForumReports({ status: "closed", page: 1 })).items).toEqual([]);

      cookieJar(cookiesMock, undefined);
      await expect(getAdminForumReports({ status: "open", page: 1 })).rejects.toThrow("REDIRECT /login");
    });
  });
});
