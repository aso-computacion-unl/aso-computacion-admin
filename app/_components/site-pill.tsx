import Link from "next/link";
import type { ReactNode } from "react";

import { BrandIsotype } from "./brand-mark";

const LINK = "relative inline-flex min-h-11 items-center rounded px-4 text-[0.9375rem] font-semibold whitespace-nowrap transition-colors";

interface SitePillProps {
  /** The section this pill heads («Foro», «Inscripciones»): named after the brand and marked as the current place. */
  section: string;
  homeHref: string;
  /** Accessible name of the brand link; it must contain the text the link shows, «ASO Computación» and the section. */
  homeLabel: string;
  /** The rest of the public site (the landing), before the section. */
  siteLinks: ReadonlyArray<{ href: string; label: string }>;
  /** Right side: the account menu or the way in, if there is one. */
  children?: ReactNode;
}

/**
 * The public sections' header (the forum and the registrations): a paper bar that floats over the page, with the brand and
 * the section's name, the site's links with the section current, and the account. The bar keeps the
 * page's content width, clear of a notch; the site links fold away below lg, where the brand already leads home. On a
 * phone held sideways it scrolls away with the page: stuck, it would take a fifth of the screen.
 */
export function SitePill({ section, homeHref, homeLabel, siteLinks, children }: SitePillProps) {
  return (
    <header className="sticky top-[max(0.625rem,env(safe-area-inset-top))] z-30 mt-[max(0.625rem,env(safe-area-inset-top))] pr-[max(0.375rem,calc(clamp(1.25rem,4.4vw,4rem)-0.875rem),env(safe-area-inset-right))] pl-[max(0.375rem,calc(clamp(1.25rem,4.4vw,4rem)-0.875rem),env(safe-area-inset-left))] [@media(max-height:31.25rem)]:relative [@media(max-height:31.25rem)]:top-0">
      <div className="mx-auto flex min-h-15 max-w-[calc(90rem-2*clamp(1.25rem,4.4vw,4rem)+1.75rem)] items-center justify-between gap-2 border-2 border-foreground bg-background py-1 pr-1.5 pl-3.5 sm:gap-4 sm:pl-5">
        <Link href={homeHref} aria-label={homeLabel} className="inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded">
          <BrandIsotype width={26} height={29} className="shrink-0" />
          <span className="min-w-0 truncate text-base leading-none font-extrabold tracking-tight sm:text-[1.1875rem]">
            ASO <span className="max-[22.5rem]:hidden">Computación</span>
          </span>{" "}
          <span className="hidden shrink-0 border-l border-border pl-3 text-[0.9375rem] leading-none font-semibold text-muted-foreground sm:inline">{section}</span>
        </Link>
        <nav aria-label="Sitio" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ul className="mr-1 hidden gap-0.5 lg:flex">
            {siteLinks.map(({ href, label }) => (
              <li key={label}>
                <a href={href} className={`${LINK} text-foreground hover:bg-card`}>
                  {label}
                </a>
              </li>
            ))}
            <li>
              <Link
                href={homeHref}
                aria-current="page"
                className={`${LINK} bg-pale text-ink`}
              >
                {section}
              </Link>
            </li>
          </ul>
          {children}
        </nav>
      </div>
    </header>
  );
}
