"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/icons";

import { goToReplyForm } from "./reply-target";

interface ReplyPillProps {
  /** The id of the block around the reply form: the pill links to it and hides while it is on screen. */
  formId: string;
  /** Who opened the thread: «Responder a …». */
  authorName: string;
  /** The reader opened the thread: they are not asked to answer themselves, the pill says «Responder en la conversación». */
  mine?: boolean;
}

/**
 * The floating «Responder a … · Escribir» pill of a thread (the landing's «Próximo» bar). It leads to the reply form
 * and puts the caret in it; while the form is on screen it slides away and leaves the tab order (`inert`). Without
 * an IntersectionObserver it simply stays. forum.css also hides it while another text field is open or in use, and on a
 * phone, where the bottom bar offers «Responder» on the pages that hold this pill.
 */
export function ReplyPill({ formId, authorName, mine = false }: ReplyPillProps) {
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
      onClick={(event) => goToReplyForm(event, formId)}
      className="reply-pill forum-wide-only fixed left-1/2 z-20 flex max-w-[calc(100vw-2rem)] items-center gap-5 rounded border-2 border-ink bg-paper py-1.5 pr-1.5 pl-5"
    >
      <b className="min-w-0 truncate text-[1.0625rem] font-bold">{mine ? "Responder en la conversación" : `Responder a ${authorName}`}</b>
      <span className="reply-pill-go inline-flex min-h-11 shrink-0 items-center gap-2 rounded bg-action px-4.5 font-semibold text-on-action">
        <Icon name="down" className="size-4.5" />
        Escribir
      </span>
    </a>
  );
}
