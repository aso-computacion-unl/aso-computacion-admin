"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/icons";

interface ReplyPillProps {
  /** The id of the block around the reply form: the pill links to it and hides while it is on screen. */
  formId: string;
  /** Who opened the thread: «Responder a …». */
  authorName: string;
  /** The reader opened the thread: they are not asked to answer themselves, the pill says «Responder en el hilo». */
  mine?: boolean;
  replyCount: number;
}

/**
 * The floating «Responder a … · Escribir» pill of a thread (the landing's «Próximo» bar). It leads to the reply form
 * and puts the caret in it; while the form is on screen it slides away and leaves the tab order (`inert`). Without
 * an IntersectionObserver it simply stays. forum.css also hides it while another text field is open or in use.
 */
export function ReplyPill({ formId, authorName, mine = false, replyCount }: ReplyPillProps) {
  const [off, setOff] = useState(false);

  useEffect(() => {
    const form = document.getElementById(formId);
    if (!form || typeof IntersectionObserver !== "function") return;

    const observer = new IntersectionObserver((entries) => setOff(entries.some((entry) => entry.isIntersecting)));

    observer.observe(form);

    return () => observer.disconnect();
  }, [formId]);

  return (
    <a
      href={`#${formId}`}
      data-off={off || undefined}
      inert={off}
      // The fragment jump would take the focus back from the box (Chrome), so the pill scrolls itself, with the page's
      // scroll-behavior (smooth unless motion is reduced), and puts the caret in. Before hydration the link jumps as usual.
      onClick={(event) => {
        const form = document.getElementById(formId);
        if (!form) return;

        event.preventDefault();
        form.scrollIntoView?.({ block: "start" });
        form.querySelector("textarea")?.focus({ preventScroll: true });
      }}
      className="thread-band reply-pill fixed left-1/2 z-20 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-full border border-border bg-deep py-2 pr-2 pl-5 sm:gap-4 sm:pl-6 text-foreground no-underline shadow-[0_10px_30px_-18px_rgb(1_13_31/0.7)]"
    >
      <span className="hidden font-mono text-sm tracking-[0.1em] whitespace-nowrap text-mist uppercase sm:inline">
        {replyCount} {replyCount === 1 ? "respuesta" : "respuestas"}
      </span>
      <b className="min-w-0 truncate text-[0.9375rem] font-bold font-stretch-[110%] sm:text-[1.0625rem]">{mine ? "Responder en el hilo" : `Responder a ${authorName}`}</b>
      <span className="reply-pill-go inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-action px-4.5 font-semibold text-on-action">
        <Icon name="down" className="size-4.5" />
        Escribir
      </span>
    </a>
  );
}
