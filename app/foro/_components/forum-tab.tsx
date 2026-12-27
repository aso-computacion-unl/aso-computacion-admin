import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/icons";

/** One tab of the forum's bottom bar, a link or a button, with the look of the admin's (admin-nav.tsx). forum.css makes it a row on a short screen. */
export const FORUM_TAB =
  "forum-tab group flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded text-xs leading-none font-bold tracking-tight whitespace-nowrap text-paper no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold";

/** What a tab shows: its icon in the pill, white on the current page, over its label. */
export function ForumTabFace({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <>
      <span className="forum-tab-pill grid h-7.5 w-13 place-items-center rounded transition-colors duration-150 ease-out group-hover:bg-blue-deep group-aria-expanded:bg-blue-deep group-aria-[current=page]:bg-paper group-aria-[current=page]:text-blue">
        <Icon name={icon} />
      </span>
      {children}
    </>
  );
}
