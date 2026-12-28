import Link from "next/link";

import { Button } from "@/components/ui/button";
import { countdown, dayAndTime, seatsText } from "@/interface/event-registration/event-ticket";
import type { OpenRegistrationEvent, OwnRegistration } from "@/interface/forum/event-registration-read";
import { cn } from "@/lib/utils";

import { CalendarLink, EventDate, EventPhoto, WhenAndWhere } from "./ticket-parts";

const hrefOf = (event: { slug: string }) => `/inscripciones/${event.slug}`;

/**
 * The activities one can still join, as the landing lists them: date, name, day and seats, and the way in, which takes
 * the whole row. On a wide screen the photo of the row under the pointer stands beside the list.
 */
export function EventList({ events, headings: Heading = "h3" }: { events: OpenRegistrationEvent[]; headings?: "h2" | "h3" }) {
  return (
    <ul className="ins-list">
      {events.map((event) => {
        const when = dayAndTime(event);

        return (
          <li key={event.slug} className="ins-row">
            <div className="ins-row-in">
              <EventDate event={event} />
              <div>
                <Heading className="ins-row-name">{event.title}</Heading>
                <p className="ins-row-when">
                  {when ? `${when}. ` : null}
                  <b>{seatsText(event)}</b>
                </p>
              </div>
              {/* Not scaled while pressed: that would pull the row's target (`::after`) in to the button, and the press would miss. */}
              <Button asChild className={cn("active:scale-none", event.state === "free" && "bg-ink hover:bg-blue-deep")}>
                <Link href={hrefOf(event)}>
                  {event.state === "free" ? "Ver detalles" : "Conseguir entrada"}
                  <span className="sr-only">: {event.title}</span>
                </Link>
              </Button>
            </div>
            <EventPhoto photo={event.photo} width={640} />
          </li>
        );
      })}
    </ul>
  );
}

/** The ones that filled up or closed: still there to read, after everything else. */
export function ClosedList({ events }: { events: OpenRegistrationEvent[] }) {
  return (
    <ul className="ins-lines">
      {events.map((event) => (
        <li key={event.slug}>
          <Link href={hrefOf(event)} className="ins-line">
            <EventDate event={event} />
            <span>
              <b>{event.title}</b>
              {event.lugar ? <small>{event.lugar}</small> : null}
            </span>
            <span className="ins-chip">{seatsText(event)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The nearest ticket of the signed-in person, large. */
export function NearestTicket({ ticket, today, calendarHref }: { ticket: OwnRegistration; today: string; calendarHref: string | null }) {
  const wait = countdown(ticket, today);

  return (
    <article className="ins-next">
      <EventPhoto photo={ticket.photo} width={640} eager />
      <div className="ins-next-in">
        {wait ? <p className="ins-wait">{wait}</p> : null}
        <EventDate event={ticket} />
        <h2>{ticket.title}</h2>
        <WhenAndWhere event={ticket} />
        {calendarHref ? <CalendarLink href={calendarHref} className="" /> : null}
      </div>
      <div className="ins-next-stub" data-ground="blue">
        <p>
          <small>Entrada a nombre de</small>
          <b>{ticket.name}</b>
        </p>
        <Button asChild>
          <Link href={hrefOf(ticket)}>
            Ver mi entrada<span className="sr-only">: {ticket.title}</span>
          </Link>
        </Button>
      </div>
    </article>
  );
}

/** The rest of their tickets, beside each other. */
export function TicketStubs({ tickets }: { tickets: OwnRegistration[] }) {
  return (
    <ul className="ins-stubs">
      {tickets.map((ticket) => (
        <li key={ticket.slug}>
          <Link href={hrefOf(ticket)} className="ins-stub" data-ground="blue">
            <EventDate event={ticket} />
            <span>
              <b>{ticket.title}</b>
              <small>{dayAndTime(ticket)}</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** What they already went to. */
export function PastTickets({ tickets }: { tickets: OwnRegistration[] }) {
  return (
    <ul className="ins-lines">
      {tickets.map((ticket) => (
        <li key={ticket.slug} className="ins-line">
          <EventDate event={ticket} />
          <span>
            <b>{ticket.title}</b>
            {ticket.lugar ? <small>{ticket.lugar}</small> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
