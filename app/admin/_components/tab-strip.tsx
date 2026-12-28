"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The box in which an area's tabs scroll sideways on a phone, from edge to edge. It starts scrolled to the current
 * tab, which may sit past the edge. `relative` makes it the tabs' offset parent.
 */
export function TabStrip({ current, children }: { current: string; children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);

  // Not `scrollIntoView`, which could also move the page.
  useEffect(() => {
    const box = strip.current;
    const tab = box?.querySelector<HTMLElement>('[aria-current="page"]');

    if (box && tab) box.scrollLeft = tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2;
  }, [current]);

  return (
    <div ref={strip} data-slot="tab-strip" className="relative min-w-0 max-w-full overflow-x-auto max-sm:-mx-(--ad-gutter) max-sm:px-(--ad-gutter) [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {children}
    </div>
  );
}
