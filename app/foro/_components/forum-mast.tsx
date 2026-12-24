import type { ReactNode } from "react";

import { ForumMetaStrip } from "./forum-meta-strip";
import { FORUM_WRAP } from "./forum-wrap";

interface ForumMastProps {
  /** The first cell of the strip: where in the forum the list is. */
  place: string;
  threadCount: number;
  categoryCount: number;
  title: string;
  lede?: ReactNode;
  /** The bar under the title: the tabs, the search and the way to start a thread. Absent while the forum has no categories. */
  bar?: ReactNode;
}

/**
 * The head of the forum's list (S12, the landing's grammar): the meta strip under an ink rule with its ink tab, the
 * wide title with its lede, then the bar with the tabs, the search and «Nuevo hilo». On a phone it is compact
 * (forum.css), with the tabs alone (the bottom bar has the rest), so the list starts in the first half of the screen.
 */
export function ForumMast({ place, threadCount, categoryCount, title, lede, bar }: ForumMastProps) {
  return (
    <section aria-labelledby="foro-titulo" className={`${FORUM_WRAP} forum-mast pt-[clamp(1.5rem,2.6vw,2.5rem)]`}>
      <ForumMetaStrip
        className="max-[22.5rem]:tracking-tight"
        place={<span className="block truncate">{place}</span>}
        tab={
          <span className="whitespace-nowrap">
            <b className="font-bold">{threadCount}</b> {threadCount === 1 ? "hilo" : "hilos"}
            <span className="max-lg:hidden">
              {" "}
              · <b className="font-bold">{categoryCount}</b> {categoryCount === 1 ? "categoría" : "categorías"}
            </span>
          </span>
        }
      />

      <div className="forum-mast-title grid gap-x-[clamp(1.5rem,3vw,3rem)] gap-y-3 py-[clamp(1.375rem,2.4vw,2.125rem)] md:grid-cols-[auto_minmax(0,1fr)] md:items-end">
        <h1 id="foro-titulo" className="forum-mask font-display text-[clamp(3rem,7vw,7rem)] leading-[0.92] font-[860] tracking-[-0.045em] uppercase wrap-anywhere">
          <span className="forum-rise">{title}</span>
        </h1>
        {lede ? <div className="forum-wide-only">{lede}</div> : null}
      </div>

      {bar ? <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 md:flex md:flex-wrap md:items-center md:justify-between md:gap-x-6 md:border-y md:border-border md:py-3.5">{bar}</div> : null}
    </section>
  );
}
