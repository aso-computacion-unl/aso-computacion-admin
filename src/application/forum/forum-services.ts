import type { ForumModerationRepository } from "../ports/forum-moderation.ports";
import type { ForumReactionRepository } from "../ports/forum-reactions.ports";
import type { ForumCategoryRepository, ForumMemberRepository, ForumPostRepository, ForumSessionRepository } from "../ports/forum.ports";
import { CheckForumSuspensionUseCase, CloseForumSessionUseCase, GetOwnForumAccountUseCase, OpenForumSessionUseCase, ResolveForumLoginUseCase, ValidateForumSessionUseCase, type ForumLoginConfig } from "./forum-auth.use-cases";
import { CreateForumCategoryUseCase, DeleteForumCategoryUseCase, ListForumCategoriesUseCase, UpdateForumCategoryUseCase } from "./forum-categories.use-cases";
import { ListForumFeedUseCase, SuggestForumThreadsUseCase } from "./forum-feed.use-case";
import { ListForumMembersUseCase, type ForumMemberDirectory } from "./forum-members.use-cases";
import {
  CreateForumThreadUseCase,
  EditForumReplyUseCase,
  EditForumThreadUseCase,
  GetForumThreadUseCase,
  ReplyToForumThreadUseCase,
} from "./forum-threads.use-cases";
import {
  DecideForumReportsUseCase,
  ListForumReportsUseCase,
  ReportForumPostUseCase,
  SetForumMemberSuspendedUseCase,
  SetForumPostHiddenUseCase,
  SetForumThreadLockedUseCase,
  UndoForumDecisionUseCase,
  UndoForumMemberSuspensionUseCase,
  UndoForumThreadLockUseCase,
} from "./forum-moderation.use-cases";
import { MarkForumBestAnswerUseCase } from "./forum-best-answer.use-case";
import { GetForumReactionsUseCase, ToggleForumReactionUseCase } from "./forum-reactions.use-cases";
import { PostingThrottle } from "./posting-throttle";

export interface ForumRepositories {
  members: ForumMemberRepository & ForumMemberDirectory;
  sessions: ForumSessionRepository;
  categories: ForumCategoryRepository;
  posts: ForumPostRepository;
  moderation: ForumModerationRepository;
  reactions: ForumReactionRepository;
}

/** Wires every forum use case over the given repositories: the container passes Prisma ones, tests pass in-memory ones. */
export function buildForumServices({ members, sessions, categories, posts, moderation, reactions }: ForumRepositories, login: ForumLoginConfig, now: () => Date = () => new Date()) {
  const throttle = new PostingThrottle(posts, now);

  return {
    resolveLogin: new ResolveForumLoginUseCase(members, login, now),
    openSession: new OpenForumSessionUseCase(sessions, now),
    validateSession: new ValidateForumSessionUseCase(sessions, now),
    checkSuspension: new CheckForumSuspensionUseCase(sessions),
    closeSession: new CloseForumSessionUseCase(sessions, now),
    ownAccount: new GetOwnForumAccountUseCase(members),
    listCategories: new ListForumCategoriesUseCase(categories),
    createCategory: new CreateForumCategoryUseCase(categories, now),
    updateCategory: new UpdateForumCategoryUseCase(categories, now),
    deleteCategory: new DeleteForumCategoryUseCase(categories),
    listFeed: new ListForumFeedUseCase(categories, posts),
    suggestThreads: new SuggestForumThreadsUseCase(categories, posts),
    getThread: new GetForumThreadUseCase(categories, posts),
    createThread: new CreateForumThreadUseCase(members, categories, posts, throttle, now),
    reply: new ReplyToForumThreadUseCase(members, posts, throttle, now),
    editThread: new EditForumThreadUseCase(members, posts, now),
    editReply: new EditForumReplyUseCase(members, posts, now),
    reportPost: new ReportForumPostUseCase(members, posts, moderation, now),
    listMembers: new ListForumMembersUseCase(members),
    listReports: new ListForumReportsUseCase(moderation),
    decideReports: new DecideForumReportsUseCase(moderation, now),
    undoDecision: new UndoForumDecisionUseCase(moderation),
    setPostHidden: new SetForumPostHiddenUseCase(moderation, now),
    setThreadLocked: new SetForumThreadLockedUseCase(moderation, now),
    undoThreadLock: new UndoForumThreadLockUseCase(moderation),
    setMemberSuspended: new SetForumMemberSuspendedUseCase(moderation, now),
    undoMemberSuspension: new UndoForumMemberSuspensionUseCase(moderation),
    toggleReaction: new ToggleForumReactionUseCase(members, posts, reactions, now),
    getReactions: new GetForumReactionsUseCase(posts, reactions),
    markBestAnswer: new MarkForumBestAnswerUseCase(members, posts),
  };
}

export type ForumServices = ReturnType<typeof buildForumServices>;
