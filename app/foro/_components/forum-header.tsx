import Link from "next/link";
import type { ReactNode } from "react";

import { LANDING_URL } from "@/interface/public/landing-site";

import { BrandIsotype } from "../../_components/brand-mark";
import { ThemeToggle } from "../../_components/theme-toggle";

// The public site the forum belongs to (the landing): the pill leads back to its home and its registrations section.
const SITE_LINKS = [
  { href: `${LANDING_URL}/`, label: "Inicio" },
  { href: `${LANDING_URL}/#inscripciones`, label: "Inscripciones" },
];

const LINK = "relative inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold whitespace-nowrap transition-colors";

/**
 * The forum's header on every forum page (S12, artboard «A · Índice editorial»): the landing's floating pill, with the
 * brand and «Foro», the site's links with «Foro» current, the theme toggle and, for a member, the account menu. The
 * pill keeps the page's content width; the site links fold away below lg, where the brand already leads home.
 */
export function ForumHeader({ account }: { account?: ReactNode }) {
  return (
    <header className="sticky top-2.5 z-30 mt-2.5 px-[max(0.375rem,calc(clamp(1.25rem,4.4vw,4rem)-0.875rem))]">
      <div className="mx-auto flex min-h-15 max-w-[calc(90rem-2*clamp(1.25rem,4.4vw,4rem)+1.75rem)] items-center justify-between gap-2 rounded-full border border-border bg-background/80 py-1.5 pr-1.5 pl-3.5 shadow-[0_10px_30px_-18px_rgb(3_34_74/0.45)] backdrop-blur-[14px] backdrop-saturate-[1.3] sm:gap-4 sm:pl-5">
        <Link href="/foro" aria-label="Foro de ASO Computación, inicio" className="inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded-full">
          <BrandIsotype width={26} height={29} className="shrink-0" />
          <span className="min-w-0 truncate font-display text-base leading-none tracking-[-0.03em] uppercase sm:text-[1.1875rem]">
            ASO <span className="font-extralight font-stretch-[75%]">Computación</span>
          </span>
          <span className="hidden shrink-0 border-l border-border pl-3 font-mono text-[0.8125rem] leading-none tracking-[0.1em] text-mist uppercase sm:inline">Foro</span>
        </Link>
        <nav aria-label="Sitio" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ul className="mr-1 hidden gap-0.5 rounded-full bg-card p-1 lg:flex">
            {SITE_LINKS.map(({ href, label }) => (
              <li key={label}>
                <a href={href} className={`${LINK} text-mist hover:bg-background/55 hover:text-foreground`}>
                  {label}
                </a>
              </li>
            ))}
            <li>
              <Link
                href="/foro"
                aria-current="page"
                className={`${LINK} bg-background text-foreground shadow-[0_1px_2px_rgb(3_34_74/0.16),0_6px_14px_-8px_rgb(3_34_74/0.45)] after:absolute after:bottom-1.25 after:left-1/2 after:-ml-0.5 after:size-1 after:rounded-full after:bg-sky`}
              >
                Foro
              </Link>
            </li>
          </ul>
          <ThemeToggle className="size-12 rounded-full bg-card text-foreground hover:bg-action hover:text-on-action" />
          {account}
        </nav>
      </div>
    </header>
  );
}
