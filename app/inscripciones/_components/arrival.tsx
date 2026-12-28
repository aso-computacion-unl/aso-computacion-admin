"use client";

import { useEffect, useRef, useState } from "react";

import { TICKET_READY_ID } from "./ticket-parts";

/*
 * Getting or cancelling a ticket makes the server draw the page again, and the button that was pressed goes with the old
 * one. The button says here what it is about to do, and whatever takes its place collects it, once, to move the focus
 * there. Set only from an event handler, so it is always empty on the server.
 */
type Arrival = "got" | "cancelled" | null;

let arrival: Arrival = null;

export function expectArrival(next: Arrival): void {
  arrival = next;
}

/** Beside a ticket: when it has just been got, the page goes up to it, the focus with it, and the ticket slides in. */
export function TicketArrival() {
  useEffect(() => {
    if (arrival !== "got") return;

    arrival = null;
    const box = document.getElementById(TICKET_READY_ID);

    box?.closest("section")?.setAttribute("data-new", "");
    window.scrollTo(0, 0);
    box?.focus({ preventScroll: true });
  }, []);

  return null;
}

/** Over the ticket office: says that the ticket was cancelled to whoever has just done it. */
export function CancelledNotice() {
  const [shown] = useState(() => arrival === "cancelled");
  const box = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!shown) return;

    arrival = null;
    box.current?.focus();
  }, [shown]);

  return shown ? (
    <p ref={box} role="status" tabIndex={-1} className="ins-ok">
      Tu entrada quedó cancelada.
    </p>
  ) : null;
}
