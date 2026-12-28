import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock } = vi.hoisted(() => ({ cookiesMock: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: cookiesMock, headers: vi.fn(async () => new Headers()) }));

import { AUTH_COOKIE_NAME } from "@/infrastructure/auth/session-jwt";
import { FORUM_COOKIE_NAME } from "@/infrastructure/forum/forum-session-jwt";
import { findSimilarThreads } from "@/interface/forum/forum-similar";
import { makeForumCategory, makeForumMember, makeForumReply, makeForumThread } from "@/tests/fakes/in-memory-forum";
import { signInAs } from "@/tests/support/test-auth";
import { signInToForumAs, testForum } from "@/tests/support/test-forum";

function jar(cookies: Record<string, string>): void {
  cookiesMock.mockResolvedValue({ get: (name: string) => (cookies[name] === undefined ? undefined : { name, value: cookies[name] }), set: vi.fn() });
}

beforeEach(() => {
  vi.stubEnv("ADMIN_SECRET", "admin-secret-admin-secret-admin-secret-1234");
  vi.stubEnv("FORUM_SESSION_SECRET", "forum-secret-forum-secret-forum-secret-1234");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  testForum.members.members.set("author", makeForumMember({ id: "author", email: "autor@unl.edu.ec", googleSub: "s-author", displayName: "Autor" }));
  testForum.store.categories.set("c1", makeForumCategory({ id: "c1" }));
  testForum.store.threads.set("t1", makeForumThread({ id: "t1", categoryId: "c1", authorId: "author", title: "Punteros en C", body: "texto privado" }));
  testForum.store.threads.set("t2", makeForumThread({ id: "t2", categoryId: "c1", authorId: "author", title: "Punteros ocultos", hiddenAt: new Date() }));
  testForum.store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t1", authorId: "author" }));
});

describe("the questions like the one being written", () => {
  it("answers nothing without a forum member: no cookie, or an admin session", async () => {
    jar({});
    expect(await findSimilarThreads("punteros")).toEqual([]);
    jar({ [AUTH_COOKIE_NAME]: await signInAs("ADMIN") });
    expect(await findSimilarThreads("punteros")).toEqual([]);
  });

  it("gives a member the titles and their state, and nothing else of the thread, never a hidden one", async () => {
    jar({ [FORUM_COOKIE_NAME]: (await signInToForumAs({ id: "member-1", displayName: "Ana" })).cookie });

    expect(await findSimilarThreads("¿Qué son los punteros?")).toEqual([{ id: "t1", title: "Punteros en C", replyCount: 1, solved: false }]);
  });

  it("looks at no more than a title's length, and takes only text", async () => {
    jar({ [FORUM_COOKIE_NAME]: (await signInToForumAs({ id: "member-1", displayName: "Ana" })).cookie });

    expect(await findSimilarThreads(`${"x ".repeat(100)}punteros`)).toEqual([]);
    expect(await findSimilarThreads({ title: "punteros" } as unknown as string)).toEqual([]);
  });

  it("answers nothing when the read fails: the suggestion is never in the way of asking", async () => {
    jar({ [FORUM_COOKIE_NAME]: (await signInToForumAs({ id: "member-1", displayName: "Ana" })).cookie });
    vi.spyOn(testForum.store.categories, "values").mockImplementation(() => {
      throw new Error("down");
    });

    expect(await findSimilarThreads("punteros")).toEqual([]);
    vi.restoreAllMocks();
  });
});
