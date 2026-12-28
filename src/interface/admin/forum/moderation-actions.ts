"use server";

/*
 * Forum moderation ("Reportes del foro"), open to ADMIN and EDITOR. The report queue page binds these;
 * every one answers `ActionResult` and writes an audit entry after the change succeeded. A hide, lock or
 * suspension that finds the target already in the wanted state answers `{ success: true, unchanged: true }`
 * and writes no entry.
 *
 *   setForumThreadHidden(threadId, hidden)         hide a thread from students, or show it again
 *   setForumReplyHidden(replyId, hidden)           same for a reply (a hidden reply stops being the best answer)
 *   setForumThreadLocked(threadId, locked)         a locked thread takes no replies and no edits
 *   setForumMemberSuspended(memberId, suspended)   suspending also signs the member out of the forum everywhere;
 *                                                  the report queue and the members list (`/admin/foro/miembros`) both bind it
 *   decideForumReports(target, reportIds, decision, note?)
 *                                                  "keep" dismisses the reports, "hide" hides the post and resolves them in one
 *                                                  step, "solve" only resolves them; note up to 500 characters. It closes the
 *                                                  reports given, the ones on the card, and no other
 *   undoForumDecision(target, decision)            these three take what the action above answered (`decision`, `at`) and
 *   undoForumThreadLock(threadId, at)              put things back only while they are as this same person left them; they
 *   undoForumMemberSuspension(memberId, at)        write their own audit entries. The sessions a suspension closed stay closed
 *
 * Reads for the pages: `getAdminForumReports()` and `getAdminForumMembers()` in ./forum-moderation-read.
 */

import { revalidatePath } from "next/cache";

import { NotFoundError } from "@/application/use-cases/use-case-error";
import { ForumUndoConflictError, type ForumDecisionKind } from "@/application/forum/forum-moderation.use-cases";
import type { ForumDecision, ForumPostTarget } from "@/application/ports/forum-moderation.ports";
import { ForumReportAlreadyClosedError } from "@/domain/forum";
import { isBestAnswerSeal, sealBestAnswer } from "@/infrastructure/forum/best-answer-seal";

import { recordAudit } from "../../audit/record-audit";
import { requireSession } from "../../auth/require-session";
import { getForumServices } from "../../forum/forum-container";
import { mapActionError as mapError, type ActionResult } from "../action-result";
import { decisionKind, entityIdSchema, postTarget, reportIds as shownReportIds, stampDate, takenDecision } from "./forum-moderation-input";
import { MEMBERS_PATH } from "./member-list-params";

// Every action starts with the session guard, before it reads any input or touches a use case (a server
// action can be POSTed to any page). Moderating is editor-level: any signed-in user. Audit summaries carry
// ids only, never a post, a reason, a note or an email.

const MODERATION_PATH = "/admin/foro/reportes";

// Asking for the state a post or account already has (a second moderator got there first) is not an error and
// not an event: the page refreshes to the real state and the audit log stays as it was.
const NO_CHANGE: ActionResult = { success: true, unchanged: true };

/** `at` names the lock or the suspension, for its undo. */
export type ForumStepResult = ActionResult & { at?: Date };
/** `bestSeal` comes with a decision that hid the best answer: its undo gives the mark back only with it. */
export type SealedForumDecision = ForumDecision & { bestSeal?: string };
export type ForumDecisionResult = ActionResult & { decision?: SealedForumDecision };

const FIELD_MESSAGES = { note: "La nota admite hasta 500 caracteres." };

const UNDONE = "se deshizo la decisión";

/** A thread and a reply differ in the entries they leave. */
const POST_AUDIT = {
  thread: { entityType: "forum_thread", hide: "forum.thread.hide", unhide: "forum.thread.unhide", hidden: "Hilo del foro oculto", shown: "Hilo del foro visible de nuevo" },
  reply: { entityType: "forum_reply", hide: "forum.reply.hide", unhide: "forum.reply.unhide", hidden: "Respuesta del foro oculta", shown: "Respuesta del foro visible de nuevo" },
} as const;

function mapActionError(error: unknown): ActionResult {
  if (error instanceof ForumReportAlreadyClosedError) {
    return { error: "Otra persona ya cerró este reporte." };
  }

  if (error instanceof ForumUndoConflictError) {
    return { error: "Ya cambió desde entonces. No se deshizo nada." };
  }

  if (error instanceof NotFoundError) {
    return { error: "No se encontró la publicación, el reporte o la cuenta. Puede que ya no exista." };
  }

  return mapError(error, FIELD_MESSAGES);
}

export async function setForumThreadHidden(threadId: string, hidden: boolean): Promise<ActionResult> {
  try {
    const actor = await requireSession();
    const hide = hidden === true;
    const id = entityIdSchema.parse(threadId);

    const { changed } = await getForumServices().setPostHidden.execute({ target: { kind: "thread", id }, hidden: hide, moderatorId: actor.userId });

    if (changed) {
      await recordAudit(actor, {
        action: hide ? "forum.thread.hide" : "forum.thread.unhide",
        entityType: "forum_thread",
        entityId: id,
        summary: hide ? "Hilo del foro oculto" : "Hilo del foro visible de nuevo",
      });
    }

    revalidatePath(MODERATION_PATH);
    return changed ? { success: true } : NO_CHANGE;
  } catch (error) {
    return mapActionError(error);
  }
}

export async function setForumReplyHidden(replyId: string, hidden: boolean): Promise<ActionResult> {
  try {
    const actor = await requireSession();
    const hide = hidden === true;
    const id = entityIdSchema.parse(replyId);

    const { changed } = await getForumServices().setPostHidden.execute({ target: { kind: "reply", id }, hidden: hide, moderatorId: actor.userId });

    if (changed) {
      await recordAudit(actor, {
        action: hide ? "forum.reply.hide" : "forum.reply.unhide",
        entityType: "forum_reply",
        entityId: id,
        summary: hide ? "Respuesta del foro oculta" : "Respuesta del foro visible de nuevo",
      });
    }

    revalidatePath(MODERATION_PATH);
    return changed ? { success: true } : NO_CHANGE;
  } catch (error) {
    return mapActionError(error);
  }
}

export async function setForumThreadLocked(threadId: string, locked: boolean): Promise<ForumStepResult> {
  try {
    const actor = await requireSession();
    const lock = locked === true;
    const id = entityIdSchema.parse(threadId);

    const outcome = await getForumServices().setThreadLocked.execute({ threadId: id, locked: lock, moderatorId: actor.userId });

    if (outcome.changed) {
      await recordAudit(actor, {
        action: lock ? "forum.thread.lock" : "forum.thread.unlock",
        entityType: "forum_thread",
        entityId: id,
        summary: lock ? "Hilo del foro cerrado" : "Hilo del foro reabierto",
      });
    }

    revalidatePath(MODERATION_PATH);
    if (!outcome.changed) return NO_CHANGE;

    return lock ? { success: true, at: outcome.at } : { success: true };
  } catch (error) {
    return mapActionError(error);
  }
}

export async function setForumMemberSuspended(memberId: string, suspended: boolean): Promise<ForumStepResult> {
  try {
    const actor = await requireSession();
    const suspend = suspended === true;
    const id = entityIdSchema.parse(memberId);

    const outcome = await getForumServices().setMemberSuspended.execute({ memberId: id, suspended: suspend, moderatorId: actor.userId });

    if (outcome.changed) {
      await recordAudit(actor, {
        action: suspend ? "forum.member.suspend" : "forum.member.reactivate",
        entityType: "forum_member",
        entityId: id,
        summary: suspend ? "Cuenta del foro suspendida y sesiones cerradas" : "Cuenta del foro reactivada",
      });
    }

    revalidatePath(MODERATION_PATH);
    revalidatePath(MEMBERS_PATH);
    if (!outcome.changed) return NO_CHANGE;

    return suspend ? { success: true, at: outcome.at } : { success: true };
  } catch (error) {
    return mapActionError(error);
  }
}

export async function decideForumReports(target: ForumPostTarget, reportIds: readonly string[], decision: ForumDecisionKind, note?: string): Promise<ForumDecisionResult> {
  try {
    const actor = await requireSession();
    const post = postTarget.parse(target);
    const taken = await getForumServices().decideReports.execute({
      target: post,
      reportIds: shownReportIds.parse(reportIds),
      decision: decisionKind.parse(decision),
      note: typeof note === "string" ? note : null,
      moderatorId: actor.userId,
    });
    const audit = POST_AUDIT[post.kind];

    if (taken.hidden) await recordAudit(actor, { action: audit.hide, entityType: audit.entityType, entityId: post.id, summary: audit.hidden });
    for (const reportId of taken.reportIds) {
      await recordAudit(actor, {
        action: decision === "keep" ? "forum.report.dismiss" : "forum.report.resolve",
        entityType: "forum_report",
        entityId: reportId,
        summary: decision === "keep" ? "Reporte del foro descartado" : "Reporte del foro resuelto",
      });
    }
    revalidatePath(MODERATION_PATH);
    return { success: true, decision: taken.wasBest ? { ...taken, bestSeal: sealBestAnswer({ replyId: post.id, at: taken.at, by: actor.userId }) } : taken };
  } catch (error) {
    return mapActionError(error);
  }
}

export async function undoForumDecision(target: ForumPostTarget, decision: SealedForumDecision): Promise<ActionResult> {
  try {
    const actor = await requireSession();
    const post = postTarget.parse(target);
    const { bestSeal, ...claimed } = takenDecision.parse(decision);
    const wasBest = claimed.wasBest && bestSeal !== undefined && isBestAnswerSeal(bestSeal, { replyId: post.id, at: claimed.at, by: actor.userId });
    const taken = { ...claimed, wasBest };
    const { reopened } = await getForumServices().undoDecision.execute({ target: post, decision: taken, moderatorId: actor.userId });
    const audit = POST_AUDIT[post.kind];

    if (taken.hidden) await recordAudit(actor, { action: audit.unhide, entityType: audit.entityType, entityId: post.id, summary: `${audit.shown}: ${UNDONE}` });
    for (const reportId of reopened) {
      await recordAudit(actor, { action: "forum.report.reopen", entityType: "forum_report", entityId: reportId, summary: `Reporte del foro abierto de nuevo: ${UNDONE}` });
    }
    revalidatePath(MODERATION_PATH);
    return { success: true };
  } catch (error) {
    return mapActionError(error);
  }
}

export async function undoForumThreadLock(threadId: string, at: Date): Promise<ActionResult> {
  try {
    const actor = await requireSession();
    const id = entityIdSchema.parse(threadId);

    await getForumServices().undoThreadLock.execute({ threadId: id, at: stampDate.parse(at), moderatorId: actor.userId });
    await recordAudit(actor, { action: "forum.thread.unlock", entityType: "forum_thread", entityId: id, summary: `Hilo del foro reabierto: ${UNDONE}` });
    revalidatePath(MODERATION_PATH);
    return { success: true };
  } catch (error) {
    return mapActionError(error);
  }
}

export async function undoForumMemberSuspension(memberId: string, at: Date): Promise<ActionResult> {
  try {
    const actor = await requireSession();
    const id = entityIdSchema.parse(memberId);

    await getForumServices().undoMemberSuspension.execute({ memberId: id, at: stampDate.parse(at), moderatorId: actor.userId });
    await recordAudit(actor, { action: "forum.member.reactivate", entityType: "forum_member", entityId: id, summary: `Cuenta del foro reactivada: ${UNDONE}` });
    revalidatePath(MODERATION_PATH);
    revalidatePath(MEMBERS_PATH);
    return { success: true };
  } catch (error) {
    return mapActionError(error);
  }
}
