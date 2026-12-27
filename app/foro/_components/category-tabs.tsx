"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import type { ThreadFilter } from "@/interface/forum/forum-display";
import { feedHref } from "@/interface/forum/forum-links";

interface CategoryTabsProps {
  categories: { slug: string; name: string; threadCount: number }[];
  /** The slug the list is narrowed to; none means every category. */
  active: string | undefined;
  /** The state stays when the category changes. */
  filter: ThreadFilter;
  /** So does the search. */
  search: string;
}

/**
 * The categories as one strip over the list, «Todas» first, each with how many questions it has. They wrap where there
 * is room; a phone scrolls the strip sideways, and it starts at the current one, which may sit past the edge.
 */
export function CategoryTabs({ categories, active, filter, search }: CategoryTabsProps) {
  const total = categories.reduce((sum, category) => sum + category.threadCount, 0);
  const entries = [{ slug: undefined, name: "Todas", threadCount: total }, ...categories];
  const strip = useRef<HTMLUListElement>(null);

  // Not `scrollIntoView`, which could also move the page.
  useEffect(() => {
    const box = strip.current;
    const tab = box?.querySelector<HTMLElement>('[aria-current="page"]');

    if (box && tab) box.scrollLeft = tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2;
  }, [active]);

  return (
    <nav aria-label="Categoría" className="min-w-0">
      <ul ref={strip} className="relative flex gap-0.5 overflow-x-auto [scrollbar-width:none] md:flex-wrap md:overflow-visible">
        {entries.map((entry) => {
          const current = entry.slug === active;

          return (
            <li key={entry.slug ?? ""} className="shrink-0">
              <Link
                href={feedHref({ category: entry.slug, filter, search })}
                aria-current={current ? "page" : undefined}
                className="group flex min-h-12 items-center gap-2 rounded-t px-3.5 text-[1.0625rem] md:px-4 font-semibold transition-colors duration-150 ease-out hover:bg-quiet focus-visible:-outline-offset-3 aria-[current=page]:bg-ink aria-[current=page]:text-paper aria-[current=page]:focus-visible:outline-gold"
              >
                {entry.name}
                <span className="text-[0.9375rem] font-medium text-muted-foreground tabular-nums group-aria-[current=page]:text-paper">
                  {entry.threadCount}
                  <span className="sr-only"> {entry.threadCount === 1 ? "pregunta" : "preguntas"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
