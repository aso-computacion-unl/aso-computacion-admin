"use server";

import { FORUM_THREAD_TITLE_MAX_LENGTH } from "@/domain/forum";
import { reportError } from "@/infrastructure/observability/report-error";

import { getForumServices } from "./forum-container";
import { ForumUnauthorizedError, requireForumMember } from "./require-forum-member";

/** A question to look at before asking the same again: its title and how it is going. */
export interface SimilarThread {
  id: string;
  title: string;
  replyCount: number;
  solved: boolean;
}

/**
 * The visible questions whose title is like the one being written, for the new-question form. A read, called while the
 * member types; it opens with the member guard like every other. Any failure is an empty list: it is only a hint.
 */
export async function findSimilarThreads(title: string): Promise<SimilarThread[]> {
  try {
    const member = await requireForumMember();

    if (typeof title !== "string") return [];

    const threads = await getForumServices().suggestThreads.similar({ title: title.slice(0, FORUM_THREAD_TITLE_MAX_LENGTH), viewerId: member.memberId });

    return threads.map(({ id, title: found, replyCount, hasBestAnswer }) => ({ id, title: found, replyCount, solved: hasBestAnswer }));
  } catch (error) {
    if (!(error instanceof ForumUnauthorizedError)) {
      console.error("The questions like the one being written could not be read.");
      reportError(error, { action: "forum-similar" });
    }

    return [];
  }
}
