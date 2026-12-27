"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { FORUM_TAB, ForumTabFace } from "./forum-tab";

interface NewThreadMenuProps {
  categories: { slug: string; name: string }[];
  /** The category the list is narrowed to: the thread goes there with no question asked. */
  currentSlug?: string;
  /** `tab`: a tab of the phone's bottom bar, whose panel opens upwards. */
  variant?: "primary" | "line" | "tab";
  /** Where the panel opens relative to the button. */
  align?: "end" | "center";
  /** The category's name in the plain link to it: «Preguntar o proponer en <categoría>», for a screen reader. */
  place?: string;
  /** The plain link leads to the page on screen. */
  current?: boolean;
}

/** Beside the search of the list, as tall as it. */
const PRIMARY = "min-h-15 px-6 text-lg";

export const newThreadHref = (slug: string) => `/foro/c/${slug}/nuevo`;

/**
 * «Preguntar o proponer» for a page that lists several categories: the thread needs one, so the button opens a choice
 * of them, each a link to the new-thread page of that category. With one category, or a list narrowed to one,
 * it is a plain link. The panel is always in the markup, hidden while closed (out of the tab order and the
 * accessibility tree); Escape, a click outside or tabbing away closes it.
 */
export function NewThreadMenu({ categories, currentSlug, variant = "primary", align = "end", place, current = false }: NewThreadMenuProps) {
  const direct = currentSlug ?? (categories.length === 1 ? categories[0]?.slug : undefined);

  if (direct) {
    if (variant === "tab") {
      return (
        <Link href={newThreadHref(direct)} aria-current={current ? "page" : undefined} className={FORUM_TAB}>
          <NewThreadTabFace />
        </Link>
      );
    }

    return (
      <Button asChild variant={variant} className={variant === "primary" ? PRIMARY : undefined}>
        <Link href={newThreadHref(direct)}>
          <Icon name="plus" />
          <span>
            Preguntar o proponer
            {place ? <span className="sr-only"> en {place}</span> : null}
          </span>
        </Link>
      </Button>
    );
  }

  return <CategoryChoice categories={categories} variant={variant} align={align} />;
}

/** Shows «Preguntar», which fits a tab, and is named «Preguntar o proponer». */
function NewThreadTabFace() {
  return (
    <ForumTabFace icon="plus">
      <span>
        Preguntar<span className="sr-only"> o proponer</span>
      </span>
    </ForumTabFace>
  );
}

function CategoryChoice({ categories, variant, align }: Required<Pick<NewThreadMenuProps, "variant" | "align">> & Pick<NewThreadMenuProps, "categories">) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    panel.current?.querySelector<HTMLElement>("a[href]")?.focus();

    const closeOutside = (event: Event) => {
      if (!root.current?.contains(event.target as Node | null)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  const control = { ref: trigger, "aria-haspopup": true, "aria-expanded": open, "aria-controls": panelId, onClick: () => setOpen((current) => !current) } as const;

  return (
    <div ref={root} className="relative">
      {variant === "tab" ? (
        <button {...control} type="button" className={FORUM_TAB}>
          <NewThreadTabFace />
        </button>
      ) : (
        <Button {...control} variant={variant} className={variant === "primary" ? PRIMARY : undefined}>
          <Icon name="plus" />
          Preguntar o proponer
          <Icon name="chev" className={cn("size-4! transition-transform duration-150", open && "rotate-180")} />
        </Button>
      )}
      <div
        ref={panel}
        id={panelId}
        hidden={!open}
        className={cn(
          variant === "tab" ? "forum-tab-panel" : "top-full mt-1.5",
          variant === "primary" ? "w-full" : "w-60",
          "absolute z-20 max-w-[calc(100vw-2rem)] rounded border-2 border-foreground bg-background p-1.5 text-left",
          align === "end" ? "right-0" : "left-1/2 -translate-x-1/2",
        )}
      >
        <p className="px-3 pt-1.5 pb-1 text-[0.9375rem] text-muted-foreground">¿En qué categoría?</p>
        {categories.map((category) => (
          <Link key={category.slug} href={newThreadHref(category.slug)} className="flex min-h-11 items-center rounded px-3 font-semibold wrap-anywhere text-foreground transition-colors hover:bg-card focus-visible:-outline-offset-2">
            {category.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
