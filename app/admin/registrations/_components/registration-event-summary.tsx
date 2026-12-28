import Link from "next/link";

import type { EventResult } from "@/application";

import { DateTile, whenAndWhere } from "../../_components/event-row-parts";
import { Panel } from "../../_components/form-layout";

/**
 * The event a registration belongs to, read-only: its title, date and place come from the event (S1), so they are
 * changed by editing the event, never typed again here.
 */
export function RegistrationEventSummary({ event }: { event: Pick<EventResult, "id" | "title" | "date" | "datePrecision" | "hora" | "lugar" | "isPublished"> }) {
  return (
    <Panel aria-label="Actividad" className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <DateTile date={event.date} precision={event.datePrecision} />
      <div className="ad-name">
        <h2>{event.title}</h2>
        <p>{whenAndWhere(event)}</p>
        {event.isPublished ? null : <p>Sin publicar: la inscripción aparece cuando la publiques.</p>}
      </div>
      <Link href={`/admin/events/${event.id}/edit`} className="ad-link">
        Editar la actividad
      </Link>
    </Panel>
  );
}
