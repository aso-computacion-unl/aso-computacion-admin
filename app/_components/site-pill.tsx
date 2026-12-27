import Link from "next/link";
import type { ReactNode } from "react";

import { BrandIsotype } from "./brand-mark";
import { ThemeToggle } from "./theme-toggle";

const LINK = "relative inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold whitespace-nowrap transition-colors";

interface SitePillProps {
  /** The section this pill heads («Foro», «Inscripciones»): named after the brand and marked as the current place. */
  section: string;
  homeHref: string;
  /** Accessible name of the brand link; it must contain the text the link shows, «ASO Computación» and the section. */
  homeLabel: string;
  /** The rest of the public site (the landing), before the section. */
  siteLinks: ReadonlyArray<{ href: string; label: string }>;
  /** Right side, after the theme toggle: the account menu or the way in, if there is one. */
  children?: ReactNode;
}

/**
 * The public sections' header (the forum and the registrations): the landing's floating pill, with the brand and the
 * section's name, the site's links with the section current, the theme toggle and the account. The pill keeps the
 * page's content width, clear of a notch; the site links fold away below lg, where the brand already leads home. On a
 * phone held sideways it scrolls away with the page: stuck, it would take a fifth of the screen.
 */
export function SitePill({ section, homeHref, homeLabel, siteLinks, children }: SitePillProps) {
  return (
    <header className="sticky top-[max(0.625rem,env(safe-area-inset-top))] z-30 mt-[max(0.625rem,env(safe-area-inset-top))] pr-[max(0.375rem,calc(clamp(1.25rem,4.4vw,4rem)-0.875rem),env(safe-area-inset-right))] pl-[max(0.375rem,calc(clamp(1.25rem,4.4vw,4rem)-0.875rem),env(safe-area-inset-left))] [@media(max-height:31.25rem)]:relative [@media(max-height:31.25rem)]:top-0">
      <div className="mx-auto flex min-h-15 max-w-[calc(90rem-2*clamp(1.25rem,4.4vw,4rem)+1.75rem)] items-center justify-between gap-2 rounded-full border border-border bg-background/80 py-1.5 pr-1.5 pl-3.5 shadow-[0_10px_30px_-18px_rgb(3_34_74/0.45)] backdrop-blur-[14px] backdrop-saturate-[1.3] sm:gap-4 sm:pl-5">
        <Link href={homeHref} aria-label={homeLabel} className="inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded-full">
          <BrandIsotype width={26} height={29} className="shrink-0" />
          <span className="min-w-0 truncate font-display text-base leading-none tracking-[-0.03em] uppercase sm:text-[1.1875rem]">
            ASO <span className="font-extralight font-stretch-[75%] max-[22.5rem]:hidden">Computación</span>
          </span>{" "}
          <span className="hidden shrink-0 border-l border-border pl-3 font-mono text-[0.8125rem] leading-none tracking-[0.1em] text-mist uppercase sm:inline">{section}</span>
        </Link>
        <nav aria-label="Sitio" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ul className="mr-1 hidden gap-0.5 rounded-full bg-card p-1 lg:flex">
            {siteLinks.map(({ href, label }) => (
              <li key={label}>
                <a href={href} className={`${LINK} text-mist hover:bg-background/55 hover:text-foreground`}>
                  {label}
                </a>
              </li>
            ))}
            <li>
              <Link
                href={homeHref}
                aria-current="page"
                className={`${LINK} bg-background text-foreground shadow-[0_1px_2px_rgb(3_34_74/0.16),0_6px_14px_-8px_rgb(3_34_74/0.45)] after:absolute after:bottom-1.25 after:left-1/2 after:-ml-0.5 after:size-1 after:rounded-full after:bg-sky`}
              >
                {section}
              </Link>
            </li>
          </ul>
          <ThemeToggle className="size-12 rounded-full bg-card text-foreground hover:bg-action hover:text-on-action" />
          {children}
        </nav>
      </div>
    </header>
  );
}
