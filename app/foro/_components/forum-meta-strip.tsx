import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface ForumMetaStripProps {
  /** The first cell: where in the forum the page is. */
  place: ReactNode;
  /** The ink tab at the end of the strip. */
  tab: ReactNode;
  className?: string;
}

/** The landing's meta strip (S12, S13): mono cells between an ink rule and a hairline, the last one an ink tab. */
export function ForumMetaStrip({ place, tab, className }: ForumMetaStripProps) {
  return (
    <div
      data-slot="meta-strip"
      className={cn("flex items-stretch border-t-2 border-b border-t-foreground border-b-border font-mono text-xs font-medium tracking-[0.1em] text-mist uppercase sm:text-sm md:whitespace-nowrap", className)}
    >
      <p className="flex min-h-11 min-w-0 items-center gap-2.5 pr-4 sm:pr-5">
        <span aria-hidden="true" className="size-2 shrink-0 bg-sky" />
        <span className="min-w-0 wrap-anywhere">{place}</span>
      </p>
      <p className="hidden min-h-11 items-center border-l border-border px-5 md:flex">Solo cuentas @unl.edu.ec</p>
      <p className="ml-auto flex min-h-11 items-center bg-action px-3.5 text-on-action sm:px-5">{tab}</p>
    </div>
  );
}
