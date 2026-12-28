"use client";

import { useState, type ReactNode } from "react";

import { Icon } from "@/components/icons";
import { cn } from "@/lib/utils";

interface MoreOptionsProps {
  /** A field inside has an error: the disclosure opens, and stays open, so the error is in sight. */
  invalid?: boolean;
  /** The summary text; an editor has one «Más opciones», and a side panel may name its own disclosure. */
  summary?: string;
  className?: string;
  children: ReactNode;
}

/** The one closed disclosure of an editor: what a record needs to exist is on the page, the rest is here. */
export function MoreOptions({ invalid = false, summary = "Más opciones", className, children }: MoreOptionsProps) {
  const [opened, setOpened] = useState(false);

  return (
    <details open={opened || invalid} onToggle={(event) => setOpened(event.currentTarget.open)} className="group min-w-0 rounded-[1.25rem] bg-pale">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 rounded-[1.25rem] px-4.5 font-semibold marker:hidden focus-visible:-outline-offset-3 [&::-webkit-details-marker]:hidden">
        {summary}
        <Icon name="chev" className="size-4 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className={cn("grid gap-x-4 gap-y-5 px-4 pt-2 pb-4 @xl:grid-cols-2", className)}>{children}</div>
    </details>
  );
}
