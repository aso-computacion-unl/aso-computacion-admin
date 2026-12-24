import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/icons";

/** One tab of the forum's bottom bar, a link or a button, with the look of the admin's (admin-nav.tsx). forum.css makes it a row on a short screen. */
export const FORUM_TAB =
  "forum-tab group flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-2xl text-[0.6875rem] leading-none font-bold tracking-tight whitespace-nowrap text-white/80 no-underline hover:text-white aria-[current=page]:text-white aria-expanded:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white";

/** What a tab shows: its icon in the pill, white on the current page, over its label. */
export function ForumTabFace({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <>
      <span className="forum-tab-pill grid h-7.5 w-13 place-items-center rounded-full transition-colors duration-150 ease-out group-hover:bg-white/8 group-aria-expanded:bg-white/8 group-aria-[current=page]:bg-white group-aria-[current=page]:text-deep">
        <Icon name={icon} />
      </span>
      {children}
    </>
  );
}
