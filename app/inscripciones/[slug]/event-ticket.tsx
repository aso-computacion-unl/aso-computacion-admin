import Link from "next/link";
import type { ReactNode } from "react";

import type { RegistrationState } from "@/application";
import { deadlineLabel, seatsOf, ticketDate } from "@/interface/event-registration/event-ticket";
import type { EventFacts } from "@/interface/forum/event-registration-read";

import { MODE_LABELS } from "../_components/registration-card";

/** The registration side of an event; absent for one that takes none. */
export interface TicketRegistration {
  state: RegistrationState;
  capacity: number | null;
  registered: number;
  deadline: Date | null;
}

const KICKERS: Record<RegistrationState, { text: string; off: boolean }> = {
  open: { text: "Inscripciones abiertas", off: false },
  full: { text: "Cupos agotados", off: true },
  closed: { text: "Inscripciones cerradas", off: true },
};

const FREE_KICKER = { text: "Evento", off: false };

interface EventTicketProps {
  event: EventFacts;
  /** What decides the stub, the strip and the seats: the three ways an event takes (or does not take) registrations. */
  mode: "unl" | "open" | "none";
  registration?: TicketRegistration;
  /** The stub: the action that depends on the mode. */
  children: ReactNode;
}

/** The strip's ink tab: when registration closes or closed, the seats taken once it is full, or when a free event is. */
function tabText(event: EventFacts, registration: TicketRegistration | undefined, free: boolean): string | null {
  if (free) return [ticketDate(event.date, event.datePrecision).label, event.hora].filter(Boolean).join(" · ");
  if (!registration) return null;
  if (registration.state === "full") return seatsOf(registration)?.summary ?? null;
  if (!registration.deadline) return null;

  // Closed means the deadline is behind: the admin accepts none later than the event's day.
  return `${registration.state === "open" ? "Cierra" : "Cerró el"} ${deadlineLabel(registration.deadline)}`;
}

/** The foot of the ticket: how many seats are left with a meter, or "Entrada libre"; null when there is nothing to say. */
function seatsFoot(registration: TicketRegistration | undefined, free: boolean): ReactNode {
  if (free) {
    return (
      <div className="ticket-seats">
        <p className="ticket-left">Entrada libre</p>
        <small>Sin cupos ni inscripción previa</small>
      </div>
    );
  }

  const seats = registration ? seatsOf(registration) : null;
  const closing = registration?.state === "open" && registration.deadline ? `${deadlineLabel(registration.deadline)} (hora de Ecuador)` : null;
  const note = seats ? [seats.summary, closing ? `cierra el ${closing}` : null].filter(Boolean).join(" · ") : closing ? `Cierra el ${closing}` : null;

  if (!seats && !note) return null;

  return (
    <div className="ticket-seats">
      {seats ? (
        <>
          <p className="ticket-left" aria-live="polite">
            {seats.left}
          </p>
          <div className="ticket-meter" aria-hidden="true">
            <i style={{ width: `${seats.filled}%` }} />
          </div>
        </>
      ) : null}
      <small>{note}</small>
    </div>
  );
}

/**
 * The landing's ticket at page scale (artboards «A · Boleto en grande»): the way back to the list and a strip with the
 * state, then the date, the title, the facts people plan around and the seats on one side of the perforation, and on
 * the other the stub where the visitor acts. The title is the page's only h1.
 */
export function EventTicket({ event, mode, registration, children }: EventTicketProps) {
  const date = ticketDate(event.date, event.datePrecision);
  const kicker = registration ? KICKERS[registration.state] : FREE_KICKER;
  const free = mode === "none";
  const tab = tabText(event, registration, free);

  return (
    <>
      <Link href="/inscripciones" className="ticket-back">
        <span aria-hidden="true">←</span> Todas las inscripciones
      </Link>

      <div className="ticket-strip">
        <p className="ticket-kicker" data-tone={kicker.off ? "off" : undefined}>
          <i aria-hidden="true" />
          {kicker.text}
        </p>
        <p className="ticket-strip-mode">{free ? "Entrada libre" : MODE_LABELS[mode]}</p>
        {tab ? <p className="ticket-strip-tab">{tab}</p> : null}
      </div>

      <div className="ticket" data-mode={mode}>
        <section className="ticket-top" aria-labelledby="event-title">
          <div className="ticket-date" aria-hidden="true">
            {date.weekday ? <span className="ticket-dow">{date.weekday}</span> : null}
            <span className="ticket-day">{date.main}</span>
            <span className="ticket-mon">{date.sub}</span>
            {event.hora ? <span className="ticket-time">{event.hora}</span> : null}
          </div>

          <div className="ticket-event">
            <p className="ticket-num">
              <time dateTime={date.iso ?? undefined}>{date.label}</time>
            </p>
            <h1 id="event-title" className="ticket-title">
              {event.title}
            </h1>
            {event.description ? (
              <p data-slot="event-description" className="ticket-desc">
                {event.description}
              </p>
            ) : null}
            {event.hora || event.lugar ? (
              <dl className="ticket-facts">
                {event.hora ? (
                  <div>
                    <dt>Hora</dt>
                    <dd>{event.hora}</dd>
                  </div>
                ) : null}
                {event.lugar ? (
                  <div>
                    <dt>Lugar</dt>
                    <dd>{event.lugar}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
            {seatsFoot(registration, free)}
          </div>
        </section>

        <div className="ticket-perf" aria-hidden="true" />

        <section className="ticket-stub" aria-label="Inscripción">
          {children}
        </section>
      </div>
    </>
  );
}
