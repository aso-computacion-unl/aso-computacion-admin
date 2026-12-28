import { beforeEach, describe, expect, it } from "vitest";

import { ListForumFeedUseCase, SuggestForumThreadsUseCase } from "@/application/forum/forum-feed.use-case";
import { FORUM_THREADS_PAGE_SIZE } from "@/application/forum/forum-threads.use-cases";
import { NotFoundError } from "@/application/use-cases/use-case-error";
import {
  InMemoryForumCategoryRepository,
  InMemoryForumMemberRepository,
  InMemoryForumPostRepository,
  InMemoryForumStore,
  makeForumCategory,
  makeForumMember,
  makeForumReply,
  makeForumThread,
} from "@/tests/fakes/in-memory-forum";

const at = (minute: number) => new Date(Date.UTC(2026, 9, 26, 12, minute));

let store: InMemoryForumStore;
let feed: ListForumFeedUseCase;
let suggest: SuggestForumThreadsUseCase;

const execute = (input: Partial<Parameters<ListForumFeedUseCase["execute"]>[0]> = {}) => feed.execute({ filter: "recent", page: 1, viewerId: "m1", ...input });

beforeEach(() => {
  const members = new InMemoryForumMemberRepository([makeForumMember({ id: "m1", displayName: "Ana" }), makeForumMember({ id: "m2", displayName: "Beto", email: "beto@unl.edu.ec", googleSub: "s2" })]);

  store = new InMemoryForumStore(members);
  feed = new ListForumFeedUseCase(new InMemoryForumCategoryRepository(store), new InMemoryForumPostRepository(store));
  suggest = new SuggestForumThreadsUseCase(new InMemoryForumCategoryRepository(store), new InMemoryForumPostRepository(store));
  store.categories.set("c1", makeForumCategory({ id: "c1", slug: "general", name: "General", sortOrder: 1 }));
  store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2 }));
  store.threads.set("t1", makeForumThread({ id: "t1", categoryId: "c1", authorId: "m2", title: "Abierto en General", createdAt: at(10) }));
  store.threads.set("t2", makeForumThread({ id: "t2", categoryId: "c2", authorId: "m1", title: "Abierto en Materias", createdAt: at(30) }));
  store.threads.set("t3", makeForumThread({ id: "t3", categoryId: "c2", authorId: "m2", title: "Resuelto en Materias", bestReplyId: "r1", createdAt: at(20) }));
  store.threads.set("t4", makeForumThread({ id: "t4", categoryId: "c1", authorId: "m2", title: "Oculto", hiddenAt: at(1), createdAt: at(40) }));
  store.threads.set("t5", makeForumThread({ id: "t5", categoryId: "c1", authorId: "m2", title: "Cerrado sin respuesta", lockedAt: at(2), createdAt: at(5) }));
});

describe("ListForumFeedUseCase", () => {
  it("lists every visible thread of every category, newest first, each with its category and its text", async () => {
    const page = await execute();

    expect(page.items.map((item) => item.title)).toEqual(["Abierto en Materias", "Resuelto en Materias", "Abierto en General", "Cerrado sin respuesta"]);
    expect(page.items[0]).toMatchObject({ id: "t2", authorName: "Ana", body: "Cuerpo", mine: true, category: { slug: "materias", name: "Materias" } });
    expect(page.items[2]).toMatchObject({ mine: false, category: { slug: "general", name: "General" } });
    expect(page).toMatchObject({ category: null, filter: "recent", total: 4, page: 1, pageCount: 1 });
  });

  it("does not move a thread up because somebody answered it: «Nuevas» goes by when it was asked", async () => {
    store.threads.set("t5", { ...store.threads.get("t5")!, lastActivityAt: at(59) });

    expect((await execute()).items.at(-1)!.id).toBe("t5");
  });

  it("carries the «me sirvió» of each thread, and whether the viewer left one", async () => {
    store.reactions.set("a", { memberId: "m1", threadId: "t1", replyId: null });
    store.reactions.set("b", { memberId: "m2", threadId: "t1", replyId: null });
    store.reactions.set("c", { memberId: "m2", threadId: "t2", replyId: null });

    const byId = Object.fromEntries((await execute()).items.map((item) => [item.id, item.reactions]));

    expect(byId).toMatchObject({ t1: { count: 2, mine: true }, t2: { count: 1, mine: false }, t3: { count: 0, mine: false } });
  });

  it("puts the most useful first under «Populares», then the most answered, then the newest", async () => {
    store.reactions.set("a", { memberId: "m1", threadId: "t5", replyId: null });
    store.replies.set("r2", makeForumReply({ id: "r2", threadId: "t1" }));

    expect((await execute({ filter: "popular" })).items.map((item) => item.id)).toEqual(["t5", "t1", "t2", "t3"]);
  });

  it("lists under «Sin responder» what can still be answered and nobody has: a hidden reply is no answer, a closed thread takes none", async () => {
    store.replies.set("r1", makeForumReply({ id: "r1", threadId: "t3" }));
    store.replies.set("r2", makeForumReply({ id: "r2", threadId: "t1", hiddenAt: at(1) }));

    expect(await execute({ filter: "unanswered" })).toMatchObject({ items: [{ id: "t2" }, { id: "t1" }], total: 2 });
  });

  it("lists a thread whose category is gone without one instead of failing", async () => {
    store.threads.set("t6", makeForumThread({ id: "t6", categoryId: "gone", authorId: "m2", title: "Sin categoría", createdAt: at(50) }));

    const page = await execute();

    expect(page.items[0]).toMatchObject({ id: "t6", title: "Sin categoría", category: null });
  });

  it("lists the threads with a best answer under the solved tab", async () => {
    expect(await execute({ filter: "solved" })).toMatchObject({ items: [{ id: "t3" }], filter: "solved", total: 1, page: 1, pageCount: 1 });
  });

  it("never lists nor counts a hidden thread", async () => {
    for (const filter of ["recent", "popular", "unanswered", "solved"] as const) expect((await execute({ filter })).items.map((item) => item.id), filter).not.toContain("t4");
    expect((await execute()).total).toBe(4);
  });

  it("narrows the list and the total to one category", async () => {
    const page = await execute({ categorySlug: "materias" });

    expect(page.items.map((item) => item.id)).toEqual(["t2", "t3"]);
    expect(page.total).toBe(2);
    expect(page.category).toEqual({ slug: "materias", name: "Materias" });
  });

  it("offers every category in display order for the filter chips, even one without threads", async () => {
    store.categories.set("c3", makeForumCategory({ id: "c3", slug: "propuestas", name: "Propuestas", sortOrder: 3 }));

    expect((await execute()).categories).toEqual([
      { slug: "general", name: "General" },
      { slug: "materias", name: "Materias" },
      { slug: "propuestas", name: "Propuestas" },
    ]);
    expect((await execute({ categorySlug: "propuestas" })).items).toEqual([]);
  });

  it("refuses an unknown category", async () => {
    await expect(execute({ categorySlug: "no-existe" })).rejects.toThrow(NotFoundError);
  });

  it("is empty when the forum has no threads", async () => {
    store.threads.clear();

    expect(await execute()).toMatchObject({ items: [], total: 0, page: 1, pageCount: 1 });
  });

  it("pages like the category list and clamps a page past the end to the last one", async () => {
    store.threads.clear();
    for (let index = 0; index < FORUM_THREADS_PAGE_SIZE + 3; index += 1) {
      store.threads.set(`p${index}`, makeForumThread({ id: `p${index}`, categoryId: "c1", title: `Hilo ${index}`, createdAt: at(index) }));
    }

    const first = await execute();
    const last = await execute({ page: 99 });

    expect(first).toMatchObject({ page: 1, pageCount: 2, total: FORUM_THREADS_PAGE_SIZE + 3 });
    expect(first.items).toHaveLength(FORUM_THREADS_PAGE_SIZE);
    expect(last).toMatchObject({ page: 2, pageCount: 2 });
    expect(last.items).toHaveLength(3);
    expect(await execute({ page: Number.NaN })).toMatchObject({ page: 1 });
  });
});

describe("ListForumFeedUseCase with a search", () => {
  const ids = async (input: Parameters<typeof execute>[0]) => (await execute(input)).items.map((item) => item.id);

  beforeEach(() => {
    store.threads.set("title", makeForumThread({ id: "title", categoryId: "c1", title: "Punteros en C", createdAt: at(50) }));
    store.threads.set("body", makeForumThread({ id: "body", categoryId: "c2", title: "Duda", body: "No entiendo los PUNTEROS", createdAt: at(49) }));
    store.threads.set("reply", makeForumThread({ id: "reply", categoryId: "c2", title: "Otra duda", bestReplyId: "r-visible", createdAt: at(48) }));
    store.replies.set("r-visible", makeForumReply({ id: "r-visible", threadId: "reply", body: "Revise los punteros" }));
  });

  it("matches the title, the body or a visible reply, ignoring case, under every tab", async () => {
    expect(await execute({ search: "punteros" })).toMatchObject({ items: [{ id: "title" }, { id: "body" }, { id: "reply" }], total: 3 });
    expect(await ids({ search: "PunTeros", filter: "solved" })).toEqual(["reply"]);
    expect(await ids({ search: "punteros", filter: "unanswered" })).toEqual(["title", "body"]);
  });

  it("combines with the category", async () => {
    expect(await execute({ search: "punteros", categorySlug: "general" })).toMatchObject({ items: [{ id: "title" }], total: 1 });
  });

  it("never matches nor counts a hidden thread or a hidden reply", async () => {
    store.threads.set("hidden", makeForumThread({ id: "hidden", categoryId: "c1", title: "secreto", hiddenAt: at(1) }));
    store.replies.set("r-in-hidden", makeForumReply({ id: "r-in-hidden", threadId: "hidden", body: "secreto" }));
    store.replies.set("r-hidden", makeForumReply({ id: "r-hidden", threadId: "title", body: "secreto", hiddenAt: at(1) }));

    expect(await execute({ search: "secreto" })).toMatchObject({ items: [], total: 0 });
  });

  it("clamps a page past the end of the results", async () => {
    expect(await execute({ search: "punteros", page: 9 })).toMatchObject({ page: 1, pageCount: 1, items: [{ id: "title" }, { id: "body" }, { id: "reply" }] });
  });
});

describe("SuggestForumThreadsUseCase", () => {
  const ids = (items: { id: string }[]) => items.map((item) => item.id);

  it("offers what waits for an answer the viewer can give: never their own, a closed or a hidden one, four at most", async () => {
    expect(ids(await suggest.waiting({ viewerId: "m1" }))).toEqual(["t3", "t1"]);

    for (let index = 0; index < 6; index += 1) store.threads.set(`w${index}`, makeForumThread({ id: `w${index}`, categoryId: "c1", authorId: "m2", createdAt: at(40 + index) }));

    expect(ids(await suggest.waiting({ viewerId: "m1" }))).toEqual(["w5", "w4", "w3", "w2"]);
  });

  it("offers more of the same category, without the thread being read", async () => {
    expect(ids(await suggest.sameCategory({ categorySlug: "materias", threadId: "t2", viewerId: "m1" }))).toEqual(["t3"]);
    expect(await suggest.sameCategory({ categorySlug: "no-existe", threadId: "t2", viewerId: "m1" })).toEqual([]);
  });

  it("finds the titles that share words with the one being written, the closest first, three at most", async () => {
    store.threads.set("near", makeForumThread({ id: "near", categoryId: "c1", title: "Punteros dobles en C", createdAt: at(1) }));
    store.threads.set("half", makeForumThread({ id: "half", categoryId: "c1", title: "Dobles matrículas", createdAt: at(50) }));
    store.threads.set("secret", makeForumThread({ id: "secret", categoryId: "c1", title: "Punteros dobles", hiddenAt: at(1) }));

    expect(ids(await suggest.similar({ title: "¿Qué son los PUNTEROS dobles?", viewerId: "m1" }))).toEqual(["near", "half"]);
  });

  it("looks for nothing while the title has only short words", async () => {
    expect(await suggest.similar({ title: "  ¿Qué es un en? ", viewerId: "m1" })).toEqual([]);
  });
});
