import type { Ref } from "react";

import { Button } from "@/components/ui/button";
import type { CancelMessage } from "@/interface/event-registration/cancel-registration";

import { Sheet } from "../../_components/ticket-parts";

/** What happened to the cancellation: the reason, and where to go next when the person can still act. */
export function CancelResult({ message, eventHref, boxRef }: { message: CancelMessage; eventHref: string; boxRef?: Ref<HTMLDivElement> }) {
  return (
    <Sheet
      title={`${message.title}.`}
      boxRef={boxRef}
      actions={
        message.backToEvent ? (
          <Button asChild variant="line">
            <a href={eventHref}>Ver la actividad</a>
          </Button>
        ) : null
      }
    >
      <p>{message.detail}</p>
    </Sheet>
  );
}
