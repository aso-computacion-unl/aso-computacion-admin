import Link from "next/link";

import type { ThreadFilter } from "@/interface/forum/forum-display";
import { feedHref } from "@/interface/forum/forum-links";

interface CategoryRailProps {
  categories: { slug: string; name: string; description: string | null; threadCount: number }[];
  /** The slug the list is narrowed to; none means every category. */
  active: string | undefined;
  /** The tab stays when the category changes. */
  filter: ThreadFilter;
  /** So does the search. */
  search: string;
}

/**
 * The index of categories beside the list (S12): «Todas» and each category numbered under an ink rule, with what it is
 * for and its count as a light mono figure. The current one is filled, ruled in ink on its edge and loses its number
 * for a sky square. Categories have no colour of their own: ink only.
 */
export function CategoryRail({ categories, active, filter, search }: CategoryRailProps) {
  const total = categories.reduce((sum, category) => sum + category.threadCount, 0);
  const entries = [{ slug: undefined, name: "Todas", description: null, threadCount: total }, ...categories];

  return (
    <nav aria-label="Categoría">
      <ol className="border-t-2 border-foreground">
        {entries.map((entry, index) => {
          const current = entry.slug === active;

          return (
            <li key={entry.slug ?? ""}>
              <Link
                href={feedHref({ category: entry.slug, filter, search })}
                aria-current={current ? "page" : undefined}
                className="grid min-h-17 grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 border-b border-border py-3.5 pr-3.5 transition-[background-color,padding] duration-200 hover:bg-card hover:pl-2.5 focus-visible:-outline-offset-2 aria-[current=page]:bg-card aria-[current=page]:pl-2.5 aria-[current=page]:shadow-[inset_4px_0_0_var(--color-foreground)]"
              >
                {current ? (
                  <span aria-hidden="true" className="size-2.5 border-2 border-foreground bg-sky" />
                ) : (
                  <span className="font-mono text-[0.8125rem] tracking-[0.06em] text-mist">{String(index).padStart(2, "0")}</span>
                )}
                <strong className="font-display text-[clamp(1.3125rem,1.7vw,1.625rem)] leading-[1.1] font-[760] font-stretch-[112%] tracking-[-0.025em] wrap-anywhere">{entry.name}</strong>
                <span className="col-start-3 row-span-2 row-start-1 font-mono text-[clamp(2.125rem,2.8vw,2.75rem)] leading-none font-light tracking-[-0.06em]">
                  {entry.threadCount}
                  <span className="sr-only"> {entry.threadCount === 1 ? "hilo" : "hilos"}</span>
                </span>
                {entry.description ? <span className="col-start-2 text-[0.9375rem] leading-snug text-mist wrap-anywhere">{entry.description}</span> : null}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
