import { ForbiddenError, NotFoundError } from "@/application/use-cases/use-case-error";
import { ForumMemberSuspendedError } from "@/domain/forum";
import { mapForumActionError, type ForumActionResult } from "@/interface/forum/forum-action-result";
import { ForumUnauthorizedError } from "@/interface/forum/require-forum-member";

/**
 * What a student is told when a UNL registration is refused for who they are (D5). The sign-in under the hood is the
 * forum's, but nothing a person reads in the registrations says "foro": the forum's own messages are about posting.
 * `sessionExpired` lets the screen offer the sign-in, which returns to the same event page.
 */
export const REGISTRATION_SESSION_EXPIRED_RESULT: ForumActionResult = {
  error: "Tu sesión terminó. Entra de nuevo con tu cuenta @unl.edu.ec para conseguir tu entrada.",
  sessionExpired: true,
};

const REGISTRATION_ACCOUNT_MESSAGE = "Tu cuenta no puede conseguir entradas. Usa tu cuenta institucional @unl.edu.ec.";
const EVENT_NOT_FOUND_MESSAGE = "No encontramos esa actividad.";

/** Maps whatever the UNL registration action caught to a Spanish result in registration words; anything else is the shared mapping's. */
export function mapRegistrationActionError(error: unknown): ForumActionResult {
  if (error instanceof ForumUnauthorizedError) {
    return REGISTRATION_SESSION_EXPIRED_RESULT;
  }

  if (error instanceof ForumMemberSuspendedError || error instanceof ForbiddenError) {
    return { error: REGISTRATION_ACCOUNT_MESSAGE };
  }

  if (error instanceof NotFoundError) {
    return { error: EVENT_NOT_FOUND_MESSAGE };
  }

  return mapForumActionError(error);
}

/** The cancellation's own wording (D7) for the two refusals that name what the student was trying to do. */
export const CANCELLATION_SESSION_EXPIRED_RESULT: ForumActionResult = {
  error: "Tu sesión terminó. Entra de nuevo con tu cuenta @unl.edu.ec para cancelar tu entrada.",
  sessionExpired: true,
};

const CANCELLATION_ACCOUNT_MESSAGE = "Tu cuenta no puede cancelar entradas. Usa tu cuenta institucional @unl.edu.ec.";

/** Like `mapRegistrationActionError`, for the action that cancels: same rules, said about cancelling instead of reserving. */
export function mapCancellationActionError(error: unknown): ForumActionResult {
  if (error instanceof ForumUnauthorizedError) {
    return CANCELLATION_SESSION_EXPIRED_RESULT;
  }

  if (error instanceof ForumMemberSuspendedError || error instanceof ForbiddenError) {
    return { error: CANCELLATION_ACCOUNT_MESSAGE };
  }

  return mapRegistrationActionError(error);
}
