import type { ForumThreadListItemResult } from "../dto/forum-result.dto";
import type { ForumReactionSummary } from "../ports/forum-reactions.ports";
import type { ForumCategoryRepository, ForumFeedFilter, ForumFeedRow, ForumPostRepository } from "../ports/forum.ports";
import { NotFoundError } from "../use-cases/use-case-error";
import { FORUM_THREADS_PAGE_SIZE } from "./forum-threads.use-cases";

export interface ForumFeedCategory {
  slug: string;
  name: string;
}

/** A row of the cross-category list: the thread as the category list shows it, plus its text and the category it belongs to. */
export interface ForumFeedItemResult extends ForumThreadListItemResult {
  /** Markdown, as written: the list shows how it starts. */
  body: string;
  reactions: ForumReactionSummary;
  /** Null only if the category vanished between the two reads. */
  category: ForumFeedCategory | null;
}

export interface ForumFeedPage {
  /** Every category in display order. */
  categories: ForumFeedCategory[];
  /** The category the list is narrowed to, if any. */
  category: ForumFeedCategory | null;
  filter: ForumFeedFilter;
  items: ForumFeedItemResult[];
  /** Visible threads of the whole scope (category, tab and search). */
  total: number;
  page: number;
  pageCount: number;
}

type CategoryRow = ForumFeedCategory & { id: string };

function toItem({ thread, authorName, replyCount, reactions }: ForumFeedRow, categories: CategoryRow[], viewerId: string): ForumFeedItemResult {
  const category = categories.find(({ id }) => id === thread.categoryId);

  return {
    id: thread.id,
    title: thread.title,
    body: thread.body,
    authorName,
    createdAt: thread.createdAt,
    lastActivityAt: thread.lastActivityAt,
    replyCount,
    reactions,
    locked: thread.lockedAt !== null,
    hasBestAnswer: thread.bestReplyId !== null,
    mine: thread.authorId === viewerId,
    category: category ? { slug: category.slug, name: category.name } : null,
  };
}

/** The forum home: the threads of every category (or of one) under one tab, hidden threads never included. */
export class ListForumFeedUseCase {
  constructor(
    private readonly categories: ForumCategoryRepository,
    private readonly posts: ForumPostRepository,
  ) {}

  async execute(input: { categorySlug?: string; filter: ForumFeedFilter; search?: string; page: number; viewerId: string }): Promise<ForumFeedPage> {
    const all = (await this.categories.list()).map(({ category }) => category);
    const selected = input.categorySlug === undefined ? null : (all.find((category) => category.slug === input.categorySlug) ?? null);

    if (input.categorySlug !== undefined && !selected) {
      throw new NotFoundError("Forum category not found");
    }

    const scope = { categoryId: selected?.id, filter: input.filter, search: input.search, viewerId: input.viewerId };
    const requested = Number.isInteger(input.page) && input.page >= 1 ? input.page : 1;
    const first = await this.posts.listFeed(scope, { offset: (requested - 1) * FORUM_THREADS_PAGE_SIZE, limit: FORUM_THREADS_PAGE_SIZE });
    const pageCount = Math.max(1, Math.ceil(first.total / FORUM_THREADS_PAGE_SIZE));
    const page = Math.min(requested, pageCount);
    // A page past the end (a stale link, an edited URL) shows the last page, not an empty one.
    const { items, total } = page === requested ? first : await this.posts.listFeed(scope, { offset: (page - 1) * FORUM_THREADS_PAGE_SIZE, limit: FORUM_THREADS_PAGE_SIZE });

    return {
      categories: all.map(({ slug, name }) => ({ slug, name })),
      category: selected && { slug: selected.slug, name: selected.name },
      filter: input.filter,
      items: items.map((row) => toItem(row, all, input.viewerId)),
      total,
      page,
      pageCount,
    };
  }
}

const SUGGESTIONS = 4;
const SIMILAR = 3;
/** Among how many of the newest titles that share a word the closest are chosen. */
const SIMILAR_CANDIDATES = 30;
const SIMILAR_WORDS = 8;

/** The words of a title that say something: long enough, once each, in lower case. */
function wordsOf(title: string): string[] {
  const words = title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 3);

  return [...new Set(words)].slice(0, SIMILAR_WORDS);
}

/** The short lists beside the forum's pages: other visible threads to go to. */
export class SuggestForumThreadsUseCase {
  constructor(
    private readonly categories: ForumCategoryRepository,
    private readonly posts: ForumPostRepository,
  ) {}

  /** Threads nobody answered yet, which the viewer could. */
  async waiting({ viewerId }: { viewerId: string }): Promise<ForumFeedItemResult[]> {
    return this.list({ filter: "unanswered", exceptAuthorId: viewerId, viewerId }, SUGGESTIONS);
  }

  /** The newest threads of the category, without the one being read. */
  async sameCategory({ categorySlug, threadId, viewerId }: { categorySlug: string; threadId: string; viewerId: string }): Promise<ForumFeedItemResult[]> {
    const category = await this.categories.findBySlug(categorySlug);

    if (!category) return [];

    return (await this.list({ filter: "recent", categoryId: category.id, viewerId }, SUGGESTIONS + 1)).filter((item) => item.id !== threadId).slice(0, SUGGESTIONS);
  }

  /** Threads whose title shares words with the one being written, those that share the most first. */
  async similar({ title, viewerId }: { title: string; viewerId: string }): Promise<ForumFeedItemResult[]> {
    const titleWords = wordsOf(title);

    if (titleWords.length === 0) return [];

    const shared = (item: ForumFeedItemResult) => titleWords.filter((word) => item.title.toLowerCase().includes(word)).length;

    return (await this.list({ filter: "recent", titleWords, viewerId }, SIMILAR_CANDIDATES)).sort((a, b) => shared(b) - shared(a)).slice(0, SIMILAR);
  }

  private async list(scope: Parameters<ForumPostRepository["listFeed"]>[0], limit: number): Promise<ForumFeedItemResult[]> {
    const [categories, { items }] = await Promise.all([this.categories.list(), this.posts.listFeed(scope, { offset: 0, limit })]);

    return items.map((row) => toItem(row, categories.map(({ category }) => category), scope.viewerId));
  }
}
