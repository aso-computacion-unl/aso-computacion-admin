import {
  ForumAlreadyReportedError,
  ForumReportAlreadyClosedError,
  parseReportReason,
  parseResolutionNote,
  type ForumReport,
} from "@/domain/forum";

import type { ForumReportItemResult } from "../dto/forum-moderation-result.dto";
import type { ForumDecision, ForumModerationChange, ForumModerationRepository, ForumModerationStamp, ForumPostTarget, ForumReportGroup, ForumReportQueue } from "../ports/forum-moderation.ports";
import type { ForumMemberRepository, ForumPostRepository } from "../ports/forum.ports";
import { NotFoundError } from "../use-cases/use-case-error";
import { activeMember, assertVisible } from "./forum-guards";

export const FORUM_REPORTS_PAGE_SIZE = 20;
const EXCERPT_LENGTH = 280;

type Clock = () => Date;

const POST_NOT_FOUND = "Forum post not found";

/** Somebody changed what a decision left, so undoing it would revert their step. Nothing was changed. */
export class ForumUndoConflictError extends Error {
  constructor() {
    super("The decision is not the current state any more");
    this.name = "ForumUndoConflictError";
  }
}

/** What a moderation step did: `changed` is false when the target was already in the wanted state, so nothing is worth auditing. `at` names the step to undo it. */
export type ForumModerationOutcome = { changed: false } | { changed: true; at: Date };

function outcomeOf(change: ForumModerationChange, { at }: ForumModerationStamp, notFound: string): ForumModerationOutcome {
  if (change === "not-found") {
    throw new NotFoundError(notFound);
  }

  return change === "changed" ? { changed: true, at } : { changed: false };
}

export class ReportForumPostUseCase {
  constructor(
    private readonly members: ForumMemberRepository,
    private readonly posts: ForumPostRepository,
    private readonly moderation: ForumModerationRepository,
    private readonly now: Clock = () => new Date(),
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async execute(input: { memberId: string; target: ForumPostTarget; reason: string }): Promise<{ id: string }> {
    const member = await activeMember(this.members, input.memberId);
    const reason = parseReportReason(input.reason);

    await assertVisible(this.posts, input.target);

    const report: ForumReport = {
      id: this.newId(),
      reporterId: member.id,
      threadId: input.target.kind === "thread" ? input.target.id : null,
      replyId: input.target.kind === "reply" ? input.target.id : null,
      reason,
      status: "OPEN",
      createdAt: this.now(),
      resolvedAt: null,
      resolvedBy: null,
      resolutionNote: null,
    };

    // The partial unique index decides: two reports racing cannot both be stored.
    if (!(await this.moderation.createReport(report))) {
      throw new ForumAlreadyReportedError();
    }

    return { id: report.id };
  }
}

function toReportItem({ reports, post }: ForumReportGroup): ForumReportItemResult {
  const closed = reports[0]?.report;

  return {
    reports: reports.map(({ report, reporterName }) => ({ id: report.id, reason: report.reason, createdAt: report.createdAt, reporterName })),
    decision: closed?.resolvedAt && closed.status !== "OPEN" ? { status: closed.status, at: closed.resolvedAt, by: closed.resolvedBy, note: closed.resolutionNote } : null,
    target: {
      kind: post.kind,
      id: post.id,
      threadId: post.threadId,
      threadTitle: post.threadTitle,
      categoryName: post.categoryName,
      postedAt: post.postedAt,
      excerpt: post.body.length > EXCERPT_LENGTH ? `${post.body.slice(0, EXCERPT_LENGTH)}…` : post.body,
      body: post.body,
      authorId: post.authorId,
      authorName: post.authorName,
      authorSuspended: post.authorSuspended,
      hidden: post.hidden,
      locked: post.locked,
    },
  };
}

export interface ForumReportsPage {
  items: ForumReportItemResult[];
  total: number;
  page: number;
  pageCount: number;
}

export class ListForumReportsUseCase {
  constructor(private readonly moderation: ForumModerationRepository) {}

  async execute(input: { status: ForumReportQueue; page: number }): Promise<ForumReportsPage> {
    const requested = Number.isInteger(input.page) && input.page >= 1 ? input.page : 1;
    const first = await this.moderation.listReports(input.status, { offset: (requested - 1) * FORUM_REPORTS_PAGE_SIZE, limit: FORUM_REPORTS_PAGE_SIZE });
    const pageCount = Math.max(1, Math.ceil(first.total / FORUM_REPORTS_PAGE_SIZE));
    const page = Math.min(requested, pageCount);
    // A page past the end (a stale link) shows the last page, not an empty one.
    const { items, total } = page === requested ? first : await this.moderation.listReports(input.status, { offset: (page - 1) * FORUM_REPORTS_PAGE_SIZE, limit: FORUM_REPORTS_PAGE_SIZE });

    return { items: items.map(toReportItem), total, page, pageCount };
  }
}

/** Leave the post and dismiss its reports, hide it and resolve them, or resolve them without hiding it. */
export type ForumDecisionKind = "keep" | "hide" | "solve";

/** One decision closes exactly the reports the moderator had in front: one filed meanwhile stays open. */
export class DecideForumReportsUseCase {
  constructor(
    private readonly moderation: ForumModerationRepository,
    private readonly now: Clock = () => new Date(),
  ) {}

  async execute(input: { target: ForumPostTarget; reportIds: readonly string[]; decision: ForumDecisionKind; note?: string | null; moderatorId: string | null }): Promise<ForumDecision> {
    const note = parseResolutionNote(input.note);
    const outcome = await this.moderation.decideReports(
      input.target,
      { reportIds: input.reportIds, hide: input.decision === "hide", status: input.decision === "keep" ? "DISMISSED" : "RESOLVED", note },
      { at: this.now(), by: input.moderatorId },
    );

    if (outcome === "not-found") {
      throw new NotFoundError("Forum report not found");
    }

    if (outcome === "closed") {
      throw new ForumReportAlreadyClosedError();
    }

    return outcome;
  }
}

export class UndoForumDecisionUseCase {
  constructor(private readonly moderation: ForumModerationRepository) {}

  async execute(input: { target: ForumPostTarget; decision: ForumDecision; moderatorId: string | null }): Promise<{ reopened: string[] }> {
    const reopened = await this.moderation.undoDecision(input.target, input.decision, input.moderatorId);

    if (reopened === null) {
      throw new ForumUndoConflictError();
    }

    return { reopened };
  }
}

export class SetForumPostHiddenUseCase {
  constructor(
    private readonly moderation: ForumModerationRepository,
    private readonly now: Clock = () => new Date(),
  ) {}

  async execute(input: { target: ForumPostTarget; hidden: boolean; moderatorId: string | null }): Promise<ForumModerationOutcome> {
    const stamp = { at: this.now(), by: input.moderatorId };

    return outcomeOf(await this.moderation.setPostHidden(input.target, input.hidden, stamp), stamp, POST_NOT_FOUND);
  }
}

export class SetForumThreadLockedUseCase {
  constructor(
    private readonly moderation: ForumModerationRepository,
    private readonly now: Clock = () => new Date(),
  ) {}

  async execute(input: { threadId: string; locked: boolean; moderatorId: string | null }): Promise<ForumModerationOutcome> {
    const stamp = { at: this.now(), by: input.moderatorId };

    return outcomeOf(await this.moderation.setThreadLocked(input.threadId, input.locked, stamp), stamp, POST_NOT_FOUND);
  }
}

export class SetForumMemberSuspendedUseCase {
  constructor(
    private readonly moderation: ForumModerationRepository,
    private readonly now: Clock = () => new Date(),
  ) {}

  async execute(input: { memberId: string; suspended: boolean; moderatorId: string | null }): Promise<ForumModerationOutcome> {
    const stamp = { at: this.now(), by: input.moderatorId };

    return outcomeOf(await this.moderation.setMemberSuspended(input.memberId, input.suspended, stamp), stamp, "Forum member not found");
  }
}

export class UndoForumThreadLockUseCase {
  constructor(private readonly moderation: ForumModerationRepository) {}

  async execute(input: { threadId: string; at: Date; moderatorId: string | null }): Promise<void> {
    if (!(await this.moderation.undoThreadLock(input.threadId, { at: input.at, by: input.moderatorId }))) {
      throw new ForumUndoConflictError();
    }
  }
}

export class UndoForumMemberSuspensionUseCase {
  constructor(private readonly moderation: ForumModerationRepository) {}

  async execute(input: { memberId: string; at: Date; moderatorId: string | null }): Promise<void> {
    if (!(await this.moderation.undoMemberSuspension(input.memberId, { at: input.at, by: input.moderatorId }))) {
      throw new ForumUndoConflictError();
    }
  }
}
