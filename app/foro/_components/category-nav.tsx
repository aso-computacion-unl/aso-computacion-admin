"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { Icon, type IconName } from "@/components/icons";
import type { ThreadFilter } from "@/interface/forum/forum-display";
import { feedHref } from "@/interface/forum/forum-links";

/** A sign for the categories the ASO starts with; any other gets the conversation's. */
const SIGNS: Record<string, IconName> = { materias: "news", equipos: "users", propuestas: "plus" };

interface CategoryNavProps {
  categories: { slug: string; name: string }[];
  /** The slug of the category being read; none is every category. */
  active?: string;
  /** On the list, its tab and its search stay when the category changes. */
  filter?: ThreadFilter;
  search?: string;
}

/** The categories, «Todo» first: a column beside what is being read, and on a phone a strip over it that scrolls sideways. */
export function CategoryNav({ categories, active, filter, search }: CategoryNavProps) {
  const strip = useRef<HTMLUListElement>(null);

  // The strip starts at the current one, which may sit past the edge. Not `scrollIntoView`, which could also move the page.
  useEffect(() => {
    const box = strip.current;
    const current = box?.querySelector<HTMLElement>("[aria-current]");

    if (box && current) box.scrollLeft = current.offsetLeft - (box.clientWidth - current.offsetWidth) / 2;
  }, [active]);

  return (
    <nav aria-label="Categorías" className="fo-nav min-w-0">
      <ul ref={strip}>
        {[{ slug: undefined, name: "Todo" }, ...categories].map(({ slug, name }) => (
          <li key={slug ?? ""}>
            <Link href={feedHref({ category: slug, filter, search })} aria-current={slug === active ? "page" : undefined}>
              <span aria-hidden="true">
                <Icon name={slug === undefined ? "home" : (SIGNS[slug] ?? "msg")} />
              </span>
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
