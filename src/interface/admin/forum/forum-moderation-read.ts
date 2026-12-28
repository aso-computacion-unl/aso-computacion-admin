import "server-only";

import type { ForumMemberFilter } from "@/application/forum/forum-members.use-cases";
import type { ForumReportQueue } from "@/application/ports/forum-moderation.ports";

import { getAuthServices } from "../../auth/auth-container";
import { getForumServices } from "../../forum/forum-container";
import { requirePageSession } from "../../auth/require-page-session";
import { actorLabel } from "../audit/audit-labels";

/** A page of the report queue: the reported posts waiting, or the decisions taken, with the name of who took each. ADMIN and EDITOR. */
export async function getAdminForumReports(input: { status: ForumReportQueue; page: number }) {
  await requirePageSession();
  const page = await getForumServices().listReports.execute(input);

  if (page.items.every((item) => item.decision === null)) return page;

  const names = new Map((await getAuthServices().listUsers.execute()).map((user) => [user.id, user.name]));

  return {
    ...page,
    items: page.items.map((item) =>
      item.decision ? { ...item, decision: { ...item.decision, by: actorLabel({ actorKind: item.decision.by === null ? "break_glass" : "user", actorUserId: item.decision.by }, names) } } : item,
    ),
  };
}

/** A page of the forum members for moderators: all of them or only the suspended, optionally matching a text. ADMIN and EDITOR. */
export async function getAdminForumMembers(input: { filter: ForumMemberFilter; search: string; page: number }) {
  await requirePageSession();
  return getForumServices().listMembers.execute(input);
}
