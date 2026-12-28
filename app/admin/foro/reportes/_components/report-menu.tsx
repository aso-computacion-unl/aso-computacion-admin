"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon, type IconName } from "@/components/icons";
import { Button } from "@/components/ui/button";

const ROW = "flex min-h-12 w-full items-center gap-3.5 rounded-[1.25rem] px-3 py-2 text-left font-semibold hover:bg-pale [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-link";

export interface ReportMenuItem {
  icon: IconName;
  label: ReactNode;
  /** A link opens apart; a button runs. */
  to: string | (() => void);
  /** It opens something in the card, which takes the focus. */
  opens?: true;
}

/** «Más opciones» of a card: a disclosure with what is done less often. Escape, a press outside or leaving it closes it. */
export function ReportMenu({ label, items }: { label: string; items: readonly ReportMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener("pointerdown", close);

    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <div
      ref={root}
      className="relative ml-auto flex-none"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;

        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Button ref={button} variant="quiet" size="icon" className="[&_svg]:size-6 [&_svg]:stroke-[3]" aria-expanded={open} aria-label={label} onClick={() => setOpen((value) => !value)}>
        <Icon name="more" />
      </Button>
      {open ? (
        <ul className="ad-float absolute top-full right-0 z-20 mt-1 w-[min(20rem,calc(100vw-4.25rem))] p-2">
          {items.map(({ icon, label: text, to, opens }) => (
            <li key={icon}>
              {typeof to === "string" ? (
                <a href={to} target="_blank" rel="noopener" className={ROW} onClick={() => setOpen(false)}>
                  <Icon name={icon} />
                  <span>{text}</span>
                </a>
              ) : (
                <button
                  type="button"
                  className={ROW}
                  onClick={() => {
                    setOpen(false);
                    if (!opens) button.current?.focus();
                    to();
                  }}
                >
                  <Icon name={icon} />
                  <span>{text}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
