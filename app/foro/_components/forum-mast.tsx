import type { ReactNode } from "react";

import { FORUM_BAND, FORUM_WRAP } from "./forum-wrap";

interface ForumMastProps {
  title: string;
  lede?: ReactNode;
  /** What the person came to do: search and ask. Absent while the forum has no categories; a phone has both in its bottom bar. */
  actions?: ReactNode;
}

/** The head of the forum's list: the title on the blue band and, under it, the search and the way to ask, before any thread. */
export function ForumMast({ title, lede, actions }: ForumMastProps) {
  return (
    <section aria-labelledby="foro-titulo" data-ground="blue" className={FORUM_BAND}>
      <div className={`${FORUM_WRAP} pt-[clamp(1.75rem,3.4vw,3.25rem)] pb-[clamp(1.75rem,3vw,2.75rem)]`}>
        <h1 id="foro-titulo" className="font-display text-[clamp(2.125rem,5.2vw,4.75rem)] leading-none wrap-anywhere">
          {title}
        </h1>
        {lede ? <p className="forum-wide-only mt-3 max-w-[60ch] text-[clamp(1.125rem,1.5vw,1.375rem)] leading-snug text-muted-foreground wrap-anywhere">{lede}</p> : null}
        {actions ? <div className="forum-wide-only mt-7 flex flex-wrap items-center gap-4">{actions}</div> : null}
      </div>
    </section>
  );
}
