import type { ForumReport } from "@/domain/forum";

/** A thread or a reply: what a student reports and a moderator hides. */
export type ForumPostTarget = { kind: "thread"; id: string } | { kind: "reply"; id: string };

/** The post a report is about, as a moderator needs to judge it. Carries no email. */
export interface ForumReportedPost {
  kind: "thread" | "reply";
  /** With `kind`, names the post to hide. */
  id: string;
  /** The thread itself, or the thread the reply belongs to: where the post lives. */
  threadId: string;
  threadTitle: string;
  categoryName: string;
  postedAt: Date;
  /** The post's own text as written; the use case adds a short excerpt of it. */
  body: string;
  authorId: string;
  authorName: string;
  authorSuspended: boolean;
  /** The post itself is hidden from students. */
  hidden: boolean;
  /** The thread is locked. */
  locked: boolean;
}

/** The reports that make one decision: the open ones on a post, or the ones a moderator closed on it at once. Oldest first, never empty. */
export interface ForumReportGroup {
  reports: { report: ForumReport; reporterName: string }[];
  post: ForumReportedPost;
}

export type ForumReportQueue = "open" | "closed";

/** What a moderator did, and when; `by` is the admin `User` id (null for an emergency session). */
export interface ForumModerationStamp {
  at: Date;
  by: string | null;
}

/** What a hide, lock or suspension did: "unchanged" when the post or account was already in the wanted state. */
export type ForumModerationChange = "changed" | "unchanged" | "not-found";

/** What a decision on the reports of a post did, and all its undo needs besides who took it. */
export interface ForumDecision {
  at: Date;
  /** The reports it closed. */
  reportIds: string[];
  /** It hid the post (false when the post already was, or was left as it is). */
  hidden: boolean;
  /** The hidden reply was its thread's best answer. */
  wasBest: boolean;
}

export interface ForumModerationRepository {
  /** False when the reporter already has an OPEN report on the target (decided by the partial unique index, not a read). */
  createReport(report: ForumReport): Promise<boolean>;
  /** Groups of reports, `total` counts groups. Open: the post that has waited longest first. Closed: the latest decision first. */
  listReports(queue: ForumReportQueue, page: { offset: number; limit: number }): Promise<{ items: ForumReportGroup[]; total: number }>;
  /**
   * Closes those of the given reports that are OPEN and about the target and, with `hide`, hides it, all or nothing.
   * "closed" when none was OPEN any more, "not-found" when none exists; nothing changes in either case.
   */
  decideReports(
    target: ForumPostTarget,
    change: { reportIds: readonly string[]; hide: boolean; status: "RESOLVED" | "DISMISSED"; note: string | null },
    stamp: ForumModerationStamp,
  ): Promise<ForumDecision | "not-found" | "closed">;
  /**
   * Reopens the reports, shows the post and gives the best answer back when none was chosen since, all or nothing.
   * A report whose author already has another OPEN one on the post stays closed: it is in the queue. Null, changing
   * nothing, unless everything still is as `by` left it at that moment. Answers the ids it reopened.
   */
  undoDecision(target: ForumPostTarget, decision: ForumDecision, by: string | null): Promise<string[] | null>;
  /** Hiding keeps the first time. Hiding a reply also clears it as its thread's best answer. "not-found" for an unknown post. */
  setPostHidden(target: ForumPostTarget, hidden: boolean, stamp: ForumModerationStamp): Promise<ForumModerationChange>;
  /** Locking keeps the first time. "not-found" for an unknown thread. */
  setThreadLocked(threadId: string, locked: boolean, stamp: ForumModerationStamp): Promise<ForumModerationChange>;
  /** Suspending also revokes every live session of the member, in the same step. Keeps the first time. "not-found" for an unknown member. */
  setMemberSuspended(memberId: string, suspended: boolean, stamp: ForumModerationStamp): Promise<ForumModerationChange>;
  /** False, changing nothing, unless the lock is the one of that stamp. */
  undoThreadLock(threadId: string, stamp: ForumModerationStamp): Promise<boolean>;
  /** False, changing nothing, unless the suspension is the one of that stamp. The revoked sessions stay revoked. */
  undoMemberSuspension(memberId: string, stamp: ForumModerationStamp): Promise<boolean>;
}
