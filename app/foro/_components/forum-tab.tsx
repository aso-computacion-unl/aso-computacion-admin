import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/icons";

/** One tab of the forum's bottom bar, a link or a button (forum.css): sky while it is the current one or open. */
export const FORUM_TAB = "forum-tab";

/** The thing to do on the page, in blue. */
export const FORUM_TAB_MAIN = "forum-tab is-main";

/** What a tab shows: its icon over its label, beside it on a short screen. */
export function ForumTabFace({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <>
      <Icon name={icon} className="size-5.5" />
      {children}
    </>
  );
}
