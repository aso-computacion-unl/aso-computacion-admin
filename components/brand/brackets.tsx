import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The two brackets of the isotype, open around the one thing the page is about: the activity you sign up for, your
 * confirmed place, the way in. One pair per page, and never as decoration (DESIGN.md, «The brackets»).
 *
 * The parts are the official outlines, flat and at one scale (`--u`, the size of a unit of the drawing): they never
 * stretch, they only slide apart as the content grows. The padding is the room their arms take, so they cross no word.
 * On a blue ground the left one turns white with the `mark` role. Hidden from assistive technology.
 */
export function Brackets({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      data-slot="brackets"
      className={cn(
        "relative pt-[calc(62*var(--u))] pr-[calc(56*var(--u))] pb-[calc(60*var(--u))] pl-[calc(52*var(--u))] [--u:0.5px] sm:[--u:0.76px]",
        className,
      )}
    >
      <svg viewBox="279.9 167.8 108.9 172.4" aria-hidden="true" focusable="false" className="pointer-events-none absolute top-0 left-0 h-[calc(172.4*var(--u))] w-[calc(108.9*var(--u))] fill-mark">
        <path d="M387.812 168.814 L387.812 201.095 L311.895 239.105 L311.895 315.321 L280.934 339.173 L280.934 223.145 Z" />
      </svg>
      {children}
      <svg viewBox="356.8 193.1 105.7 178.5" aria-hidden="true" focusable="false" className="pointer-events-none absolute right-0 bottom-0 h-[calc(178.5*var(--u))] w-[calc(105.7*var(--u))] fill-bracket">
        <path d="M431.159 214.613 L431.159 302.228 L357.844 339.8 L357.844 370.569 L461.509 318.789 L461.509 194.145 Z" />
      </svg>
    </div>
  );
}
