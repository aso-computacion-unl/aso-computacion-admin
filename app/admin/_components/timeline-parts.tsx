import type { CSSProperties, ReactNode, Ref } from "react";

import { cn } from "@/lib/utils";

/** A small tag: a date, a position or a type. */
export function Stamp({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("ad-chip tabular-nums", className)}>{children}</span>;
}

interface TimelineItemProps {
  itemRef?: Ref<HTMLLIElement>;
  style?: CSSProperties;
  children: ReactNode;
  /** What the forum's list still passes; the panel's rows say their state in words. */
  published?: boolean;
  lane?: "trunk";
}

/** One row of the forum's category list, which lays out its own columns. */
export function TimelineItem({ itemRef, style, children }: TimelineItemProps) {
  return (
    <li ref={itemRef} style={style} className="tl-item">
      <article className="tl-card">{children}</article>
    </li>
  );
}
