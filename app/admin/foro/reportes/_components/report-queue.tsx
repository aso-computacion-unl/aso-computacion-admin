"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Keeps the keyboard in the queue: when the button in use goes away with its card, the focus passes to the card that took
 * its place, or to what is left when there is none.
 */
export function ReportQueue({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const last = useRef<{ element: HTMLElement; place: number } | null>(null);
  const cards = () => [...(root.current?.querySelectorAll<HTMLElement>('[data-slot="report-card"]') ?? [])];

  // On every render: the server sends the queue again after each step.
  useEffect(() => {
    if (!last.current || last.current.element.isConnected || document.activeElement !== document.body) return;

    const left = cards();
    const card = left[last.current.place] ?? left.at(-1);

    last.current = null;
    (card?.querySelector<HTMLElement>("[data-decide]") ?? card?.querySelector<HTMLElement>("button, a") ?? root.current)?.focus({ preventScroll: true });
  });

  return (
    <div
      ref={root}
      tabIndex={-1}
      className="outline-none"
      onFocus={(event) => {
        if (event.target !== root.current) last.current = { element: event.target, place: cards().findIndex((card) => card.contains(event.target)) };
      }}
    >
      {children}
    </div>
  );
}
