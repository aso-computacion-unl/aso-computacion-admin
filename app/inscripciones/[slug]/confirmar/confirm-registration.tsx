"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { confirmOutcomeMessage, submitConfirmation, type ConfirmMessage } from "@/interface/event-registration/confirm-registration";

import { Problem, Sheet } from "../../_components/ticket-parts";
import { ConfirmResult } from "./confirm-result";

interface ConfirmRegistrationProps {
  slug: string;
  /** The signed token of the email link; the server checks it again on POST. */
  token: string;
  /** What is being confirmed: the event with its day and hour. */
  summary: string;
  /** What is shown once the seat is the person's: the ticket, and the event's `.ics` or null when there is nothing to add. */
  ticket: { calendarHref: string | null; pass: ReactNode };
  /** The registration page, where an expired or unusable link sends the person. */
  formHref: string;
}

/**
 * The button of the confirm page. Opening the link confirms nothing (mail scanners and link previews open every
 * link): the seat is only requested when the person presses this, with a POST. The answer replaces the button.
 */
export function ConfirmRegistration({ slug, token, summary, ticket, formHref }: ConfirmRegistrationProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<ConfirmMessage | null>(null);
  const sending = useRef(false);
  const resultBox = useRef<HTMLDivElement>(null);
  const done = message !== null && !message.retry;

  // The result takes the focus when it appears: a keyboard user would otherwise never reach it.
  useEffect(() => {
    if (done) resultBox.current?.focus();
  }, [done]);

  async function confirm() {
    if (sending.current) return;

    sending.current = true;
    setPending(true);

    const outcome = await submitConfirmation(slug, token);

    sending.current = false;
    setPending(false);
    setMessage(confirmOutcomeMessage(outcome));

    // The seats of the pages behind change when the seat is taken, and when it turns out to be gone.
    if (outcome.kind === "confirmed" || outcome.kind === "full") router.refresh();
  }

  if (message && done) {
    return <ConfirmResult message={message} ticket={ticket} formHref={formHref} boxRef={resultBox} />;
  }

  return (
    <Sheet
      title="Un último clic."
      actions={
        <Button aria-disabled={pending || undefined} onClick={pending ? undefined : confirm}>
          {pending ? "Confirmando…" : "Confirmar mi entrada"}
        </Button>
      }
    >
      <p>{summary}</p>
      {message ? (
        <Problem>
          <b>{message.title}.</b> {message.detail}
        </Problem>
      ) : null}
    </Sheet>
  );
}
