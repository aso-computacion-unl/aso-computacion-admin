import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { BrandIsotype } from "./brand-mark";

const TAB =
  "inline-flex min-h-11 items-center rounded-full px-2.5 text-[0.9375rem] font-semibold whitespace-nowrap transition-colors duration-200 ease-out hover:bg-pale min-[22.5rem]:px-3.5 min-[22.5rem]:text-base md:px-4.5 aria-[current=page]:bg-ink aria-[current=page]:text-paper";

interface SitePillProps {
  /** The section this bar heads («Foro», «Inscripciones»): its tab is the current one. */
  section: string;
  homeHref: string;
  /** Accessible name of the brand link; it must contain the text the link shows, «ASO Computación», and the section. */
  homeLabel: string;
  /** The rest of the public site (the landing), before the section. `wide`: only from lg, a phone has no room for it. */
  siteLinks: ReadonlyArray<{ href: string; label: string; wide?: boolean }>;
  /** Right side: the account menu or the way in, if there is one. */
  children?: ReactNode;
}

/**
 * The public sections' header (the forum and the registrations): a white bar from edge to edge that stays at the top, with
 * the brand, the site's sections as pills and the account at the end. Its content lines up with the page's
 * (`--site-gutter`, inside `--site-width`), and `--site-bar` (globals.css) is its height. On a phone held sideways it scrolls away with the
 * page: stuck, it would take a fifth of the screen.
 */
export function SitePill({ section, homeHref, homeLabel, siteLinks, children }: SitePillProps) {
  return (
    <header className="sticky top-0 z-30 h-(--site-bar) bg-background pt-[env(safe-area-inset-top)] [@media(max-height:31.25rem)]:relative">
      <div className="mx-auto flex h-full max-w-(--site-width) items-center gap-1 pr-[max(var(--site-gutter),env(safe-area-inset-right))] pl-[max(var(--site-gutter),env(safe-area-inset-left))] md:gap-3">
        <Link href={homeHref} aria-label={homeLabel} className="mr-auto inline-flex min-h-11 min-w-11 shrink-0 items-center gap-3 rounded-full">
          <BrandIsotype width={29} height={32} className="shrink-0" />
          <span className="text-[1.0625rem] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap max-md:hidden">ASO Computación</span>
        </Link>
        <nav aria-label="Sitio">
          <ul className="flex gap-1">
            {siteLinks.map(({ href, label, wide }) => (
              <li key={label} className={cn("flex", wide && "max-lg:hidden")}>
                <a href={href} className={TAB}>
                  {label}
                </a>
              </li>
            ))}
            <li className="flex">
              <Link href={homeHref} aria-current="page" className={TAB}>
                {section}
              </Link>
            </li>
          </ul>
        </nav>
        {children ? <div className="flex shrink-0 items-center">{children}</div> : null}
      </div>
    </header>
  );
}
