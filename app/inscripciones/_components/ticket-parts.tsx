import Link from "next/link";
import type { ReactNode, Ref } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { dayAndTime, ticketDate } from "@/interface/event-registration/event-ticket";
import type { EventFacts } from "@/interface/forum/event-registration-read";
import { PRIVACY_URL } from "@/interface/public/landing-site";
import { thumbnailUrl } from "@/lib/cloudinary-thumbnail";

export type EventPhotoFacts = { url: string; alt: string } | null;
type Dated = Pick<EventFacts, "date" | "datePrecision">;

/** The calendar and envelope glyphs (the shared icon set has neither), on the same grid and stroke. */
function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}

export const MailGlyph = () => <Glyph d="M3.5 6h17v12h-17zM4 7l8 6 8-6" />;

/** The event's public `.ics`. */
export function CalendarLink({ href, className = "bg-paper hover:bg-pale" }: { href: string; className?: string }) {
  return (
    <Button asChild variant="line" className={className}>
      <a href={href}>
        <Glyph d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />
        Agregar a mi calendario
      </a>
    </Button>
  );
}

/** The date as the landing shows it, a big figure and its month; read out in full. */
export function EventDate({ event }: { event: Dated }) {
  const date = ticketDate(event.date, event.datePrecision);

  if (!date) return <p className="ins-date is-pending">Fecha por definir</p>;

  return (
    <p className="ins-date">
      <time className="sr-only" dateTime={date.iso}>
        {date.label}
      </time>
      <span aria-hidden="true">{date.main}</span>
      <small aria-hidden="true">{date.sub}</small>
    </p>
  );
}

/** The weekday with the hour over the place, whichever there is. */
export function WhenAndWhere({ event }: { event: Dated & Pick<EventFacts, "hora" | "lugar"> }) {
  const when = dayAndTime(event);

  return when || event.lugar ? (
    <p className="ins-when">
      {when ? <b>{when}</b> : null}
      {event.lugar ? <span>{event.lugar}</span> : null}
    </p>
  ) : null;
}

/** A photo of the gallery at about the size it is shown. Decorative unless it says otherwise: the title beside it names the event. */
export function EventPhoto({ photo, width, alt = "", eager = false }: { photo: EventPhotoFacts; width: number; alt?: string; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return photo ? <img src={thumbnailUrl(photo.url, width)} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" className="ins-photo" /> : null;
}

export function BackToList({ children = "Todas las actividades" }: { children?: ReactNode }) {
  return (
    <Link href="/inscripciones" className="ins-link">
      <Icon name="left" className="size-4.5" />
      {children}
    </Link>
  );
}

/** The site's privacy policy, beside the data it is about. In another tab: what the person already typed stays here. */
export function PrivacyLink() {
  return (
    <a href={PRIVACY_URL} target="_blank" rel="noopener" className="ins-inline">
      Cómo los cuidamos<span className="sr-only">: política de privacidad (se abre en otra pestaña)</span>
    </a>
  );
}

/** What went wrong, with an icon beside the words. */
export function Problem({ children, boxRef }: { children: ReactNode; boxRef?: Ref<HTMLDivElement> }) {
  return (
    <div ref={boxRef} role="alert" tabIndex={boxRef ? -1 : undefined} className="ins-alert">
      <Icon name="alert" className="size-5" />
      <p>{children}</p>
    </div>
  );
}

/** Why there is nothing to get any more, and the way to the other activities. */
export function ClosedRegistration({ state }: { state: "full" | "closed" }) {
  return (
    <>
      <h2>{state === "full" ? "Entradas agotadas." : "Las inscripciones cerraron."}</h2>
      {state === "full" ? <p>Si alguien cancela, su entrada vuelve a aparecer aquí.</p> : null}
      <OtherActivities />
    </>
  );
}

export function OtherActivities() {
  return (
    <Button asChild className="w-full">
      <Link href="/inscripciones">Ver otras actividades</Link>
    </Button>
  );
}

/** Where the text of a ticket the person has starts; the focus goes there when they have just got it (arrival.tsx). */
export const TICKET_READY_ID = "ticket-ready";

interface OwnedTicketProps {
  title: string;
  /** What to do with it, under the title. */
  children: ReactNode;
  calendarHref: string | null;
  /** The way to let the seat go, if there is one. */
  quit?: ReactNode;
  /** The ticket itself: `TicketPass`. */
  pass: ReactNode;
  /** Set where the ticket replaces what the person was looking at, to move the focus to it. */
  boxRef?: Ref<HTMLDivElement>;
}

/** The person is in: what to do, beside their ticket. There is nothing to scan: the board has the list of names. */
export function OwnedTicket({ title, children, calendarHref, quit, pass, boxRef }: OwnedTicketProps) {
  return (
    <section className="ins-mine" data-new={boxRef ? "" : undefined}>
      <div className="ins-mine-in">
        <div ref={boxRef} id={TICKET_READY_ID} role={boxRef ? "status" : undefined} tabIndex={-1} className="ins-mine-text">
          <span className="ins-mark" aria-hidden="true">
            <Icon name="check" className="size-7.5" />
          </span>
          <h1>{title}.</h1>
          <div className="ins-lead">{children}</div>
          {calendarHref ? <CalendarLink href={calendarHref} /> : null}
          {quit}
          <BackToList>Ver más actividades</BackToList>
        </div>
        {pass}
      </div>
    </section>
  );
}

/** The ticket. `name` is null only where the page cannot know it (the confirmation link names nobody). */
export function TicketPass({ event, photo, name }: { event: EventFacts; photo: EventPhotoFacts; name: string | null }) {
  return (
    <article className="ins-pass" aria-label="Tu entrada">
      <EventPhoto photo={photo} width={420} />
      <div className="ins-pass-in">
        <EventDate event={event} />
        <h2>{event.title}</h2>
        <WhenAndWhere event={event} />
      </div>
      <div className="ins-pass-stub" data-ground="blue">
        <small>{name ? "Entrada a nombre de" : "Tu entrada"}</small>
        <b>{name ?? "Di tu nombre al llegar"}</b>
      </div>
    </article>
  );
}

/** One thing to read and one to do, in the middle of the page: confirming, cancelling and what came of it. */
export function Sheet({ title, children, actions, boxRef }: { title: string; children?: ReactNode; actions?: ReactNode; boxRef?: Ref<HTMLDivElement> }) {
  return (
    <section className="ins-single">
      <div ref={boxRef} role={boxRef ? "status" : undefined} tabIndex={boxRef ? -1 : undefined} className="ins-sheet">
        <h1>{title}</h1>
        {children}
        {actions ? <div className="ins-actions">{actions}</div> : null}
      </div>
    </section>
  );
}

/** A missing page and a failure: what happened and the ways on. */
export function ScreenMessage({ title, children, actions, alert = false }: { title: string; children: ReactNode; actions: ReactNode; alert?: boolean }) {
  return (
    <section role={alert ? "alert" : undefined} className="ins-message">
      <div>
        <h1>{title}</h1>
        {children}
        <div className="ins-actions">{actions}</div>
      </div>
    </section>
  );
}
