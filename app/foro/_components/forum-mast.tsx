import type { ReactNode } from "react";

import { FORUM_WRAP } from "./forum-wrap";

interface ForumMastProps {
  /** The first cell of the strip: where in the forum the list is. */
  place: string;
  threadCount: number;
  categoryCount: number;
  title: string;
  lede?: ReactNode;
  /** The bar under the title: the tabs and the way to start a thread. Absent while the forum has no categories. */
  bar?: ReactNode;
}

/**
 * The head of the forum's list (S12, the landing's grammar): the meta strip under an ink rule with its ink tab, the
 * wide title with its lede, then the bar with the tabs and «Nuevo hilo».
 */
export function ForumMast({ place, threadCount, categoryCount, title, lede, bar }: ForumMastProps) {
  return (
    <section aria-labelledby="foro-titulo" className={`${FORUM_WRAP} pt-[clamp(1.5rem,2.6vw,2.5rem)]`}>
      <div data-slot="meta-strip" className="flex items-stretch border-t-2 border-b border-t-foreground border-b-border font-mono text-xs font-medium tracking-[0.1em] text-mist uppercase sm:text-sm md:whitespace-nowrap">
        <p className="flex min-h-11 min-w-0 items-center gap-2.5 pr-4 sm:pr-5">
          <span aria-hidden="true" className="size-2 shrink-0 bg-sky" />
          <span className="min-w-0 wrap-anywhere">{place}</span>
        </p>
        <p className="hidden min-h-11 items-center border-l border-border px-5 md:flex">Solo cuentas @unl.edu.ec</p>
        <p className="ml-auto flex min-h-11 items-center bg-action px-3.5 text-on-action sm:px-5">
          <span>
            <b className="font-bold">{threadCount}</b> {threadCount === 1 ? "hilo" : "hilos"} · <b className="font-bold">{categoryCount}</b> {categoryCount === 1 ? "categoría" : "categorías"}
          </span>
        </p>
      </div>

      <div className="grid gap-x-[clamp(1.5rem,3vw,3rem)] gap-y-3 py-[clamp(1.375rem,2.4vw,2.125rem)] md:grid-cols-[auto_minmax(0,1fr)] md:items-end">
        <h1 id="foro-titulo" className="forum-mask font-display text-[clamp(3rem,7vw,7rem)] leading-[0.92] font-[860] tracking-[-0.045em] uppercase wrap-anywhere">
          <span className="forum-rise">{title}</span>
        </h1>
        {lede}
      </div>

      {bar ? <div className="grid gap-3 md:flex md:flex-wrap md:items-center md:justify-between md:gap-x-6 md:border-y md:border-border md:py-3.5">{bar}</div> : null}
    </section>
  );
}
