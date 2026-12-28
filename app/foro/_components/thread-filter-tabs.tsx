import Link from "next/link";

import type { ThreadFilter } from "@/interface/forum/forum-display";

const TABS: { filter: ThreadFilter; label: string }[] = [
  { filter: "recent", label: "Nuevas" },
  { filter: "popular", label: "Populares" },
  { filter: "unanswered", label: "Sin responder" },
  { filter: "solved", label: "Resueltas" },
];

interface ThreadFilterTabsProps {
  active: ThreadFilter;
  /** The URL of each tab: the list decides which parameters travel with it. */
  hrefFor: (filter: ThreadFilter) => string;
}

/** What the list shows, as links: the tab lives in the URL, works without scripts and can be shared. */
export function ThreadFilterTabs({ active, hrefFor }: ThreadFilterTabsProps) {
  return (
    <nav aria-label="Mostrar" className="fo-tabs">
      {TABS.map(({ filter, label }) => (
        <Link key={filter} href={hrefFor(filter)} aria-current={filter === active ? "page" : undefined} className="fo-tab">
          {label}
        </Link>
      ))}
    </nav>
  );
}
