import { beforeEach, describe, expect, it } from "vitest";

import { ListForumFeedUseCase } from "@/application/forum/forum-feed.use-case";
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

const execute = (input: Partial<Parameters<ListForumFeedUseCase["execute"]>[0]> = {}) => feed.execute({ state: "open", page: 1, viewerId: "m1", ...input });

beforeEach(() => {
  const members = new InMemoryForumMemberRepository([makeForumMember({ id: "m1", displayName: "Ana" }), makeForumMember({ id: "m2", displayName: "Beto", email: "beto@unl.edu.ec", googleSub: "s2" })]);

  store = new InMemoryForumStore(members);
  feed = new ListForumFeedUseCase(new InMemoryForumCategoryRepository(store), new InMemoryForumPostRepository(store));
  store.categories.set("c1", makeForumCategory({ id: "c1", slug: "general", name: "General", sortOrder: 1 }));
  store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2 }));
  store.threads.set("t1", makeForumThread({ id: "t1", categoryId: "c1", authorId: "m2", title: "Abierto en General", lastActivityAt: at(10) }));
  store.threads.set("t2", makeForumThread({ id: "t2", categoryId: "c2", authorId: "m1", title: "Abierto en Materias", lastActivityAt: at(30) }));
  store.threads.set("t3", makeForumThread({ id: "t3", categoryId: "c2", authorId: "m2", title: "Resuelto en Materias", bestReplyId: "r1", lastActivityAt: at(20) }));
  store.threads.set("t4", makeForumThread({ id: "t4", categoryId: "c1", authorId: "m2", title: "Oculto", hiddenAt: at(1), lastActivityAt: at(40) }));
  store.threads.set("t5", makeForumThread({ id: "t5", categoryId: "c1", authorId: "m2", title: "Cerrado sin respuesta", lockedAt: at(2), lastActivityAt: at(5) }));
});

describe("ListForumFeedUseCase", () => {
  it("lists the open threads of every category, newest activity first, each with its category", async () => {
    const page = await execute();

    expect(page.items.map((item) => item.title)).toEqual(["Abierto en Materias", "Abierto en General", "Cerrado sin respuesta"]);
    expect(page.items[0]).toMatchObject({ id: "t2", authorName: "Ana", mine: true, category: { slug: "materias", name: "Materias" } });
    expect(page.items[1]).toMatchObject({ mine: false, category: { slug: "general", name: "General" } });
    expect(page.category).toBeNull();
  });

  it("lists a thread whose category is gone without one instead of failing", async () => {
    store.threads.set("t6", makeForumThread({ id: "t6", categoryId: "gone", authorId: "m2", title: "Sin categoría", lastActivityAt: at(50) }));

    const page = await execute();

    expect(page.items[0]).toMatchObject({ id: "t6", title: "Sin categoría", category: null });
  });

  it("lists the solved threads under the solved tab and counts both tabs", async () => {
    const page = await execute({ state: "solved" });

    expect(page.items.map((item) => item.id)).toEqual(["t3"]);
    expect(page.counts).toEqual({ open: 3, solved: 1 });
    expect(page).toMatchObject({ state: "solved", total: 1, page: 1, pageCount: 1 });
  });

  it("never lists nor counts a hidden thread", async () => {
    const page = await execute();

    expect(page.items.map((item) => item.id)).not.toContain("t4");
    expect(page.counts.open).toBe(3);
  });

  it("narrows the list and the counts to one category", async () => {
    const page = await execute({ categorySlug: "materias" });

    expect(page.items.map((item) => item.id)).toEqual(["t2"]);
    expect(page.counts).toEqual({ open: 1, solved: 1 });
    expect(page.category).toEqual({ slug: "materias", name: "Materias", description: null });
  });

  it("carries the description of the category the list is narrowed to, and only that one", async () => {
    store.categories.set("c2", makeForumCategory({ id: "c2", slug: "materias", name: "Materias", sortOrder: 2, description: "Dudas de las materias" }));

    const page = await execute({ categorySlug: "materias" });

    expect(page.category).toEqual({ slug: "materias", name: "Materias", description: "Dudas de las materias" });
    expect(page.categories).toEqual([
      { slug: "general", name: "General" },
      { slug: "materias", name: "Materias" },
    ]);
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

  it("is empty, with zero counts, when the forum has no threads", async () => {
    store.threads.clear();

    expect(await execute()).toMatchObject({ items: [], counts: { open: 0, solved: 0 }, total: 0, page: 1, pageCount: 1 });
  });

  it("pages like the category list and clamps a page past the end to the last one", async () => {
    store.threads.clear();
    for (let index = 0; index < FORUM_THREADS_PAGE_SIZE + 3; index += 1) {
      store.threads.set(`p${index}`, makeForumThread({ id: `p${index}`, categoryId: "c1", title: `Hilo ${index}`, lastActivityAt: at(index) }));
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
    store.threads.set("title", makeForumThread({ id: "title", categoryId: "c1", title: "Punteros en C", lastActivityAt: at(50) }));
    store.threads.set("body", makeForumThread({ id: "body", categoryId: "c2", title: "Duda", body: "No entiendo los PUNTEROS", lastActivityAt: at(49) }));
    store.threads.set("reply", makeForumThread({ id: "reply", categoryId: "c2", title: "Otra duda", bestReplyId: "r-visible", lastActivityAt: at(48) }));
    store.replies.set("r-visible", makeForumReply({ id: "r-visible", threadId: "reply", body: "Revise los punteros" }));
  });

  it("matches the title, the body or a visible reply, ignoring case, and counts each tab with the search", async () => {
    const open = await execute({ search: "punteros" });

    expect(open.items.map((item) => item.id)).toEqual(["title", "body"]);
    expect(open).toMatchObject({ counts: { open: 2, solved: 1 }, total: 2 });
    expect(await ids({ search: "PunTeros", state: "solved" })).toEqual(["reply"]);
  });

  it("combines with the category", async () => {
    expect(await execute({ search: "punteros", categorySlug: "materias" })).toMatchObject({ items: [{ id: "body" }], counts: { open: 1, solved: 1 } });
  });

  it("never matches nor counts a hidden thread or a hidden reply", async () => {
    store.threads.set("hidden", makeForumThread({ id: "hidden", categoryId: "c1", title: "secreto", hiddenAt: at(1) }));
    store.replies.set("r-in-hidden", makeForumReply({ id: "r-in-hidden", threadId: "hidden", body: "secreto" }));
    store.replies.set("r-hidden", makeForumReply({ id: "r-hidden", threadId: "title", body: "secreto", hiddenAt: at(1) }));

    expect(await execute({ search: "secreto" })).toMatchObject({ items: [], counts: { open: 0, solved: 0 }, total: 0 });
  });

  it("clamps a page past the end of the results", async () => {
    expect(await execute({ search: "punteros", page: 9 })).toMatchObject({ page: 1, pageCount: 1, items: [{ id: "title" }, { id: "body" }] });
  });
});
