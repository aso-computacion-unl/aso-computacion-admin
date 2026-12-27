import Link from "next/link";

import type { ThreadFilter } from "@/interface/forum/forum-display";

interface ThreadFilterTabsProps {
  active: ThreadFilter;
  /** The URL of each tab: the list decides which parameters travel with it. */
  hrefFor: (filter: ThreadFilter) => string;
  counts: Record<ThreadFilter, number>;
}

const TABS = [
  { filter: "open", label: "Abiertos" },
  { filter: "solved", label: "Resueltos" },
] as const;

/**
 * Abiertos / Resueltos as two links (S12): square mono cells in an ink frame, the current one solid ink, each with its
 * count. The filter lives in the URL, works without scripts and can be shared. Full width on a phone.
 */
export function ThreadFilterTabs({ active, hrefFor, counts }: ThreadFilterTabsProps) {
  return (
    <nav aria-label="Estado de los hilos" className="flex border-2 border-foreground">
      {TABS.map(({ filter, label }) => (
        <Link
          key={filter}
          href={hrefFor(filter)}
          aria-current={filter === active ? "page" : undefined}
          className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 px-1.5 font-mono text-[0.8125rem] font-medium tracking-[0.04em] uppercase sm:gap-2.5 sm:px-4.5 sm:text-sm sm:tracking-[0.08em] transition-colors not-first:border-l-2 not-first:border-foreground hover:bg-card aria-[current=page]:bg-action aria-[current=page]:text-on-action md:flex-none"
        >
          {label}
          <span className="border border-current px-1.5 py-1 text-[0.8125rem] leading-none font-semibold">{counts[filter]}</span>
        </Link>
      ))}
    </nav>
  );
}
