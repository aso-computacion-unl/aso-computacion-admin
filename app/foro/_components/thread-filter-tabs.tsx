import Link from "next/link";

import type { ThreadFilter } from "@/interface/forum/forum-display";

interface ThreadFilterTabsProps {
  active: ThreadFilter;
  /** The URL of each state: the list decides which parameters travel with it. */
  hrefFor: (filter: ThreadFilter) => string;
  counts: Record<ThreadFilter, number>;
}

const TABS = [
  { filter: "open", label: "Abiertas" },
  { filter: "solved", label: "Resueltas" },
] as const;

/** Abiertas / Resueltas as two links in one frame, each with its count. The filter lives in the URL, works without scripts and can be shared. */
export function ThreadFilterTabs({ active, hrefFor, counts }: ThreadFilterTabsProps) {
  return (
    <nav aria-label="Estado de las preguntas" className="flex rounded border-2 border-ink">
      {TABS.map(({ filter, label }) => (
        <Link
          key={filter}
          href={hrefFor(filter)}
          aria-current={filter === active ? "page" : undefined}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 px-4 font-semibold transition-colors duration-150 ease-out hover:bg-quiet focus-visible:-outline-offset-3 aria-[current=page]:bg-ink aria-[current=page]:text-paper aria-[current=page]:focus-visible:outline-gold"
        >
          {label}
          <span className="text-[0.9375rem] font-medium tabular-nums">{counts[filter]}</span>
        </Link>
      ))}
    </nav>
  );
}
