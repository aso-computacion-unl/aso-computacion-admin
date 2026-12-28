import "server-only";

import { Prisma, type ForumMember as MemberRow } from "@/generated/prisma/client";

import type {
  ForumDecision,
  ForumModerationChange,
  ForumModerationRepository,
  ForumModerationStamp,
  ForumPostTarget,
  ForumReportedPost,
  ForumReportGroup,
  ForumReportQueue,
} from "@/application/ports/forum-moderation.ports";
import type { ForumReport } from "@/domain/forum";

import { prisma } from "../prisma/client";

const AUTHOR = { select: { id: true, displayName: true, status: true } } as const;
const CATEGORY = { select: { name: true } } as const;

/** Only names, ids and the post's own text are read: no email and no Google id ever leave the table. */
const REPORT_INCLUDE = {
  reporter: { select: { displayName: true } },
  thread: { select: { id: true, title: true, body: true, createdAt: true, hiddenAt: true, lockedAt: true, author: AUTHOR, category: CATEGORY } },
  reply: { select: { id: true, body: true, createdAt: true, hiddenAt: true, author: AUTHOR, thread: { select: { id: true, title: true, lockedAt: true, category: CATEGORY } } } },
} satisfies Prisma.ForumReportInclude;

type ReportRecord = Prisma.ForumReportGetPayload<{ include: typeof REPORT_INCLUDE }>;

const suspended = (author: Pick<MemberRow, "status">) => author.status === "SUSPENDED";

function toReport(row: ReportRecord): ForumReport {
  return {
    id: row.id,
    reporterId: row.reporterId,
    threadId: row.threadId,
    replyId: row.replyId,
    reason: row.reason,
    status: row.status,
    createdAt: row.createdAt,
    resolvedAt: row.resolvedAt,
    resolvedBy: row.resolvedBy,
    resolutionNote: row.resolutionNote,
  };
}

function toPost({ thread, reply }: ReportRecord): ForumReportedPost | null {
  const post = reply ?? thread;
  const home = reply?.thread ?? thread;

  if (!post || !home) return null;

  return {
    kind: reply ? "reply" : "thread",
    id: post.id,
    threadId: home.id,
    threadTitle: home.title,
    categoryName: home.category.name,
    postedAt: post.createdAt,
    body: post.body,
    authorId: post.author.id,
    authorName: post.author.displayName,
    authorSuspended: suspended(post.author),
    hidden: post.hiddenAt !== null,
    locked: home.lockedAt !== null,
  };
}

/** Rolls a transaction back when the state is not the one to undo. */
class StaleUndo extends Error {}

const isUniqueViolation = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

const onTarget = (target: ForumPostTarget) => (target.kind === "thread" ? { threadId: target.id } : { replyId: target.id });

type Step = Prisma.TransactionClient;

/** Deciding to hide a post and undoing it wait for each other here: a post already hidden is a write that matches nothing, so it would not wait. */
async function holdPost(tx: Step, { kind, id }: ForumPostTarget): Promise<void> {
  if (kind === "thread") await tx.$queryRaw`SELECT "id" FROM "ForumThread" WHERE "id" = ${id} FOR NO KEY UPDATE`;
  else await tx.$queryRaw`SELECT "id" FROM "ForumReply" WHERE "id" = ${id} FOR NO KEY UPDATE`;
}

/** Hides or shows a post unless it already is. A reply stops being the best answer: same lock order as marking one, reply and then thread. */
async function writeHidden(tx: Step, target: ForumPostTarget, hidden: boolean, stamp: ForumModerationStamp): Promise<{ count: number; wasBest: boolean }> {
  const where = { id: target.id, hiddenAt: hidden ? null : { not: null } };
  const data = hidden ? { hiddenAt: stamp.at, hiddenBy: stamp.by } : { hiddenAt: null, hiddenBy: null };

  if (target.kind === "thread") return { count: (await tx.forumThread.updateMany({ where, data })).count, wasBest: false };

  const { count } = await tx.forumReply.updateMany({ where, data });
  const best = hidden ? await tx.forumThread.updateMany({ where: { bestReplyId: target.id }, data: { bestReplyId: null } }) : { count: 0 };

  return { count, wasBest: best.count > 0 };
}

/** The statement matched nothing: the row is either already in the wanted state or not there at all. */
const unchangedOrMissing = (exists: boolean): ForumModerationChange => (exists ? "unchanged" : "not-found");

export class ForumModerationPrismaRepository implements ForumModerationRepository {
  async createReport(report: ForumReport): Promise<boolean> {
    try {
      await prisma.forumReport.create({ data: report });
      return true;
    } catch (error) {
      if (isUniqueViolation(error)) return false;

      throw error;
    }
  }

  async listReports(queue: ForumReportQueue, page: { offset: number; limit: number }): Promise<{ items: ForumReportGroup[]; total: number }> {
    // One statement counts the groups and orders them: only the page's reports and posts are read after it.
    const groups =
      queue === "open"
        ? (
            await prisma.forumReport.groupBy({ by: ["threadId", "replyId"], where: { status: "OPEN" }, _min: { createdAt: true }, orderBy: [{ _min: { createdAt: "asc" } }, { threadId: "asc" }, { replyId: "asc" }] })
          ).map(({ threadId, replyId }) => ({ threadId, replyId, status: "OPEN" as const }))
        : (
            await prisma.forumReport.groupBy({
              by: ["threadId", "replyId", "resolvedAt", "resolvedBy"],
              where: { status: { not: "OPEN" } },
              orderBy: [{ resolvedAt: "desc" }, { threadId: "asc" }, { replyId: "asc" }, { resolvedBy: "asc" }],
            })
          ).map((group) => ({ ...group, status: { not: "OPEN" as const } }));
    const shown = groups.slice(page.offset, page.offset + page.limit);
    const rows = shown.length === 0 ? [] : await prisma.forumReport.findMany({ where: { OR: shown }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: REPORT_INCLUDE });
    const items = shown.flatMap((group) => {
      const own = rows.filter(
        (row) => row.threadId === group.threadId && row.replyId === group.replyId && (!("resolvedAt" in group) || (row.resolvedAt?.getTime() === group.resolvedAt?.getTime() && row.resolvedBy === group.resolvedBy)),
      );
      const post = own[0] && toPost(own[0]);

      return post ? [{ post, reports: own.map((row) => ({ report: toReport(row), reporterName: row.reporter.displayName })) }] : [];
    });

    return { items, total: groups.length };
  }

  async decideReports(
    target: ForumPostTarget,
    change: { reportIds: readonly string[]; hide: boolean; status: "RESOLVED" | "DISMISSED"; note: string | null },
    stamp: ForumModerationStamp,
  ): Promise<ForumDecision | "not-found" | "closed"> {
    const asked = { id: { in: [...change.reportIds] }, ...onTarget(target) };

    return prisma.$transaction(async (tx) => {
      if (change.hide) await holdPost(tx, target);

      // The reports go first: of two moderators deciding at once only one matches the OPEN rows, and the other hides nothing.
      const closed = await tx.forumReport.updateManyAndReturn({
        where: { ...asked, status: "OPEN" },
        data: { status: change.status, resolvedAt: stamp.at, resolvedBy: stamp.by, resolutionNote: change.note },
        select: { id: true },
      });

      if (closed.length === 0) return (await tx.forumReport.count({ where: asked })) > 0 ? "closed" : "not-found";

      const { count, wasBest } = change.hide ? await writeHidden(tx, target, true, stamp) : { count: 0, wasBest: false };

      return { at: stamp.at, reportIds: closed.map((row) => row.id), hidden: count > 0, wasBest };
    });
  }

  async undoDecision(target: ForumPostTarget, decision: ForumDecision, by: string | null): Promise<string[] | null> {
    try {
      return await prisma.$transaction(async (tx) => {
        const mine = { id: { in: decision.reportIds }, ...onTarget(target), status: { not: "OPEN" as const }, resolvedAt: decision.at, resolvedBy: by };

        if (decision.hidden) await holdPost(tx, target);
        if ((await tx.forumReport.count({ where: mine })) !== decision.reportIds.length) throw new StaleUndo();

        // A later decision found the post hidden and left no stamp on it: showing it now would go against that one.
        if (decision.hidden && (await tx.forumReport.count({ where: { ...onTarget(target), id: { notIn: decision.reportIds }, status: { not: "OPEN" }, resolvedAt: { gte: decision.at } } })) > 0) throw new StaleUndo();

        // Who reported the post again is in the queue already, and may have only one OPEN report on it.
        const queued = await tx.forumReport.findMany({ where: { ...onTarget(target), status: "OPEN" }, select: { reporterId: true } });
        const wanted = { ...mine, reporterId: { notIn: queued.map((row) => row.reporterId) } };
        const expected = await tx.forumReport.count({ where: wanted });
        const reopened = await tx.forumReport.updateManyAndReturn({
          where: wanted,
          data: { status: "OPEN", resolvedAt: null, resolvedBy: null, resolutionNote: null },
          select: { id: true },
        });

        // The same undo, twice at once.
        if (reopened.length !== expected) throw new StaleUndo();

        if (decision.hidden) {
          const where = { id: target.id, hiddenAt: decision.at, hiddenBy: by };
          const data = { hiddenAt: null, hiddenBy: null };
          const { count } = target.kind === "thread" ? await tx.forumThread.updateMany({ where, data }) : await tx.forumReply.updateMany({ where, data });

          if (count === 0) throw new StaleUndo();
          if (decision.wasBest && target.kind === "reply") {
            await tx.forumThread.updateMany({ where: { bestReplyId: null, replies: { some: { id: target.id } } }, data: { bestReplyId: target.id } });
          }
        }

        return reopened.map((row) => row.id);
      });
    } catch (error) {
      if (error instanceof StaleUndo) return null;
      // A reporter reported again between the read and the write, and the whole step went back: this time that report is seen.
      if (isUniqueViolation(error)) return this.undoDecision(target, decision, by);

      throw error;
    }
  }

  async setPostHidden(target: ForumPostTarget, hidden: boolean, stamp: ForumModerationStamp): Promise<ForumModerationChange> {
    return prisma.$transaction(async (tx) => {
      const { count } = await writeHidden(tx, target, hidden, stamp);

      if (count > 0) return "changed";

      const where = { id: target.id };

      return unchangedOrMissing((target.kind === "thread" ? await tx.forumThread.count({ where }) : await tx.forumReply.count({ where })) > 0);
    });
  }

  async setThreadLocked(threadId: string, locked: boolean, stamp: ForumModerationStamp): Promise<ForumModerationChange> {
    const data = locked ? { lockedAt: stamp.at, lockedBy: stamp.by } : { lockedAt: null, lockedBy: null };
    const { count } = await prisma.forumThread.updateMany({ where: { id: threadId, lockedAt: locked ? null : { not: null } }, data });

    return count > 0 ? "changed" : unchangedOrMissing((await prisma.forumThread.count({ where: { id: threadId } })) > 0);
  }

  async setMemberSuspended(memberId: string, suspend: boolean, stamp: ForumModerationStamp): Promise<ForumModerationChange> {
    return prisma.$transaction(async (tx) => {
      const { count } = suspend
        ? await tx.forumMember.updateMany({ where: { id: memberId, status: "ACTIVE" }, data: { status: "SUSPENDED", suspendedAt: stamp.at, suspendedBy: stamp.by } })
        : await tx.forumMember.updateMany({ where: { id: memberId, status: "SUSPENDED" }, data: { status: "ACTIVE", suspendedAt: null, suspendedBy: null } });

      if (suspend) {
        // Also when the member was already suspended: whatever session survived is closed now. Reactivating does not bring any back.
        await tx.forumSession.updateMany({ where: { memberId, revokedAt: null }, data: { revokedAt: stamp.at } });
      }

      return count > 0 ? "changed" : unchangedOrMissing((await tx.forumMember.count({ where: { id: memberId } })) > 0);
    });
  }

  async undoThreadLock(threadId: string, stamp: ForumModerationStamp): Promise<boolean> {
    const { count } = await prisma.forumThread.updateMany({ where: { id: threadId, lockedAt: stamp.at, lockedBy: stamp.by }, data: { lockedAt: null, lockedBy: null } });

    return count > 0;
  }

  async undoMemberSuspension(memberId: string, stamp: ForumModerationStamp): Promise<boolean> {
    const { count } = await prisma.forumMember.updateMany({
      where: { id: memberId, status: "SUSPENDED", suspendedAt: stamp.at, suspendedBy: stamp.by },
      data: { status: "ACTIVE", suspendedAt: null, suspendedBy: null },
    });

    return count > 0;
  }
}
