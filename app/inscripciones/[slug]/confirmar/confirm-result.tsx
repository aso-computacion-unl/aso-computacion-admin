import type { ReactNode, Ref } from "react";

import { Button } from "@/components/ui/button";
import type { ConfirmMessage } from "@/interface/event-registration/confirm-registration";

import { OwnedTicket, Sheet } from "../../_components/ticket-parts";

interface ConfirmResultProps {
  message: ConfirmMessage;
  formHref: string;
  /** The ticket and its calendar, once there is one. */
  ticket?: { calendarHref: string | null; pass: ReactNode };
  boxRef?: Ref<HTMLDivElement>;
}

/** What happened to the confirmation: the ticket, or why there is none and where to go next. */
export function ConfirmResult({ message, formHref, ticket, boxRef }: ConfirmResultProps) {
  if (message.reserved && ticket) {
    return (
      <OwnedTicket title={message.title} calendarHref={ticket.calendarHref} pass={ticket.pass} boxRef={boxRef}>
        <p>{message.detail}</p>
      </OwnedTicket>
    );
  }

  return (
    <Sheet
      title={`${message.title}.`}
      boxRef={boxRef}
      actions={
        message.backToForm ? (
          <Button asChild>
            <a href={formHref}>Volver a la actividad</a>
          </Button>
        ) : null
      }
    >
      <p>{message.detail}</p>
    </Sheet>
  );
}
