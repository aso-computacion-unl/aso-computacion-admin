import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { EventRegistrationStatus } from "@/application";
import { deadlineLabel, seatsText } from "@/interface/event-registration/event-ticket";
import type { EventFacts, OpenRegistrationEvent } from "@/interface/forum/event-registration-read";

import { EventList } from "../_components/registration-card";
import { BackToList, EventDate, EventPhoto, WhenAndWhere, type EventPhotoFacts } from "../_components/ticket-parts";
import { TicketBar } from "./ticket-bar";

type Seats = Pick<EventRegistrationStatus, "state" | "capacity" | "registered" | "deadline">;

const seatsLeftOf = ({ capacity, registered }: Seats) => (capacity === null ? null : Math.max(0, capacity - registered));

/** What one gets, as in any ticket office: one entry, free, how many are left and until when. */
export function TicketOrder({ status }: { status: Seats }) {
  const { state, capacity, registered, deadline } = status;

  return (
    <div className="ins-order">
      <h2>
        <span>1 entrada</span> <span>Gratis</span>
      </h2>
      <p>{seatsText({ state, seatsLeft: seatsLeftOf(status) })}</p>
      {capacity !== null ? (
        <span className="ins-seats" aria-hidden="true">
          <i style={{ width: `${Math.min(100, Math.round((registered / capacity) * 100))}%` }} />
        </span>
      ) : null}
      {deadline ? <p>{`Cierra el ${deadlineLabel(deadline)} (hora de Ecuador)`}</p> : null}
    </div>
  );
}

interface EventTicketProps {
  event: EventFacts;
  photo: EventPhotoFacts;
  /** Other events to join, under this one. */
  others: OpenRegistrationEvent[];
  /** The seats, while there is a ticket to get here: a phone then keeps the way to it at its foot. */
  onSale: Seats | null;
  /** The ticket office: the action that depends on the event's mode and on who is asking. */
  children: ReactNode;
}

/** The event's page, sold like any other ticket: the photo, what and when, the ticket office, and then what it is about. */
export function EventTicket({ event, photo, others, onSale, children }: EventTicketProps) {
  return (
    <>
      <article className="ins-event" data-photo={photo ? "" : undefined}>
        {photo ? (
          <figure className="ins-event-photo">
            <EventPhoto photo={photo} width={960} alt={photo.alt} eager />
          </figure>
        ) : null}

        <div className="ins-event-side">
          <div className="ins-event-facts">
            <BackToList />
            <EventDate event={event} />
            <h1>{event.title}</h1>
            <WhenAndWhere event={event} />
            {event.para ? <p className="ins-when">Para {event.para}</p> : null}
          </div>
          <section id="cupo" className="ins-ticket" aria-label="Tu entrada">
            {children}
          </section>
        </div>

        {event.description || event.highlights.length > 0 ? (
          <section className="ins-about">
            <h2>De qué va</h2>
            {event.description ? (
              <p data-slot="event-description" className="ins-lead">
                {event.description}
              </p>
            ) : null}
            {event.highlights.length > 0 ? (
              <ul>
                {event.highlights.map((highlight) => (
                  <li key={highlight}>
                    <Icon name="check" className="size-5.5 text-link" />
                    {highlight}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {others.length > 0 ? (
          <section className="ins-also">
            <h2>También vienen</h2>
            <EventList events={others} />
          </section>
        ) : null}
      </article>

      {onSale ? (
        <TicketBar>
          <span>
            <b>Gratis</b>
            <small>{seatsText({ state: onSale.state, seatsLeft: seatsLeftOf(onSale) })}</small>
          </span>
          <Button asChild className="px-5">
            <a href="#cupo">Conseguir entrada</a>
          </Button>
        </TicketBar>
      ) : null}
    </>
  );
}
