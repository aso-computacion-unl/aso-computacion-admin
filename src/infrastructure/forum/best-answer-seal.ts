import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { getSessionSecret } from "../auth/session-jwt";

/**
 * Proof that a moderator's decision hid the best answer of a thread. The mark is gone from the database by then and only
 * the author of the question may choose one, so the undo that gives it back takes this from the page, never its word.
 */
export function sealBestAnswer({ replyId, at, by }: { replyId: string; at: Date; by: string | null }): string {
  return createHmac("sha256", getSessionSecret()).update(JSON.stringify(["forum-best-answer", replyId, at.getTime(), by])).digest("hex");
}

export function isBestAnswerSeal(seal: string, decision: Parameters<typeof sealBestAnswer>[0]): boolean {
  const expected = Buffer.from(sealBestAnswer(decision));
  const received = Buffer.from(seal);

  return received.length === expected.length && timingSafeEqual(received, expected);
}
