/*
 * What the moderation queue shows. Nothing here carries an email or a Google id. `authorId` is the member's
 * internal id, the handle a moderator needs to suspend the account; it is for the admin only and never
 * reaches a student page.
 */

export interface ForumReportItemResult {
  /** Oldest first, never empty. */
  reports: { id: string; reason: string; createdAt: Date; reporterName: string }[];
  /** Null while the reports are open. `by` is an admin `User` id, null for an emergency session. */
  decision: { status: "RESOLVED" | "DISMISSED"; at: Date; by: string | null; note: string | null } | null;
  target: {
    kind: "thread" | "reply";
    /** With `kind`, names the post to hide. */
    id: string;
    threadId: string;
    threadTitle: string;
    categoryName: string;
    postedAt: Date;
    /** The start of the post's text, what the card shows first. */
    excerpt: string;
    /** The whole text: a moderator has no student session to read it in the forum. */
    body: string;
    authorId: string;
    authorName: string;
    authorSuspended: boolean;
    hidden: boolean;
    locked: boolean;
  };
}
