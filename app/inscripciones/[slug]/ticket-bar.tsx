"use client";

import { useEffect, useState, type ReactNode } from "react";

/** A phone's way down to the ticket office, at the foot of the screen; it leaves while the office itself is on screen. */
export function TicketBar({ children }: { children: ReactNode }) {
  const [off, setOff] = useState(false);

  useEffect(() => {
    const office = document.getElementById("cupo");

    if (!office) return;

    const seen = new IntersectionObserver(([entry]) => setOff(entry?.isIntersecting ?? false), { threshold: 0.35 });

    seen.observe(office);

    return () => seen.disconnect();
  }, []);

  return (
    <div className="ins-bar" data-off={off || undefined}>
      {children}
    </div>
  );
}
