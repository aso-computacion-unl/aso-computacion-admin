"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const START_EVENT = "aso:navigation-start";
/** A page that arrives sooner than this needs no sign: a flash of the bar would only distract. */
const SHOW_AFTER_MS = 150;
/** A navigation that ends where it began (a redirect back) changes nothing to notice, so the bar gives up by itself. */
const GIVE_UP_AFTER_MS = 10_000;

/** Called by `instrumentation-client.ts`, the only place Next announces that a navigation started. */
export function announceNavigation(url: string): void {
  window.dispatchEvent(new CustomEvent<string>(START_EVENT, { detail: url }));
}

/** An address without its hash, and with its search written the same way whoever built it. */
function pageOf(pathname: string, search: URLSearchParams | string): string {
  return `${pathname}?${new URLSearchParams(search)}`;
}

/**
 * A thin bar at the top while the next page loads: pages are rendered per request and have no `loading.tsx`, which
 * would answer 200 before a page can say 404 or redirect. Mounted once by the root layout, inside a Suspense boundary
 * (`useSearchParams`).
 */
export function NavigationProgress() {
  const here = pageOf(usePathname(), useSearchParams());
  /** The page that was open when the bar appeared; once another one is open, the navigation is over. */
  const [leaving, setLeaving] = useState<string | null>(null);

  if (leaving !== null && leaving !== here) setLeaving(null);

  useEffect(() => {
    let show: number | undefined;
    let hide: number | undefined;

    const cancel = () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };

    // Next announces the start inside the navigation's own transition, where a state change would wait for the new page.
    // The timers take it out of there, the immediate one included.
    const onStart = (event: Event) => {
      const url = new URL((event as CustomEvent<string>).detail, window.location.href);

      cancel();

      // Compared with the page on screen and not with the address bar, which on Back already has the page being loaded.
      if (pageOf(url.pathname, url.search) === here) {
        hide = window.setTimeout(() => setLeaving(null));

        return;
      }

      show = window.setTimeout(() => setLeaving(here), SHOW_AFTER_MS);
      hide = window.setTimeout(() => setLeaving(null), GIVE_UP_AFTER_MS);
    };

    window.addEventListener(START_EVENT, onStart);

    return () => {
      cancel();
      window.removeEventListener(START_EVENT, onStart);
    };
  }, [here]);

  if (leaving !== here) return null;

  // Over the sticky bars (z-30, z-40) and the form modal (z-45), under the skip links and the questions (z-100). It
  // slows down on its way to 90 % and never says "done": how much is left is not known.
  return (
    <div
      data-slot="navigation-progress"
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-60 h-[3px] origin-left scale-x-90 bg-sky transition-transform duration-[10s] ease-reveal motion-reduce:transition-none starting:scale-x-0"
    />
  );
}
