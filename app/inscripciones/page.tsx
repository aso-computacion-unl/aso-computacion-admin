import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { todayInEcuador } from "@/domain/calendar-date";
import { calendarHrefFor, getOpenRegistrationEvents, getOwnRegistrations } from "@/interface/forum/event-registration-read";
import { parseForumLoginError } from "@/interface/forum/forum-login-errors";
import { getForumMember } from "@/interface/forum/require-forum-member";

import { LOGIN_PROBLEM_MESSAGES } from "./_components/login-problems";
import { ClosedList, EventList, NearestTicket, PastTickets, TicketStubs } from "./_components/registration-card";
import { Problem } from "./_components/ticket-parts";

// The layout's title template covers the pages below this segment, not the page of the segment itself.
export const metadata: Metadata = { title: { absolute: "Inscripciones — ASO Computación" } };

// Reads the session and the live seat counts: never prerendered.
export const dynamic = "force-dynamic";

type Param = string | string[] | undefined;

/**
 * The public list of the upcoming events: the ones to join, then the full and the closed ones (D8). It asks for no
 * sign-in: the header offers an optional UNL access (S1). Whoever is signed in is greeted and finds their own tickets
 * first, the nearest one large, and the events they already have leave the list below.
 */
export default async function RegistrationsListPage({ searchParams }: { searchParams: Promise<{ error?: Param }> }) {
  const now = new Date();
  const [events, member, own, { error }] = await Promise.all([getOpenRegistrationEvents(now), getForumMember(), getOwnRegistrations(now), searchParams]);
  // A sign-in started from the header that failed comes back here with its code (`?error=`); anything else is ignored.
  const problem = parseForumLoginError(error);
  const [nearest, ...others] = own.upcoming;
  const mine = new Set(own.upcoming.map((ticket) => ticket.slug));
  const rest = events.filter((event) => !mine.has(event.slug));
  const toJoin = rest.filter((event) => event.state === "open" || event.state === "free");
  const over = rest.filter((event) => event.state === "full" || event.state === "closed");
  const title = toJoin.length === 0 ? (nearest ? "No hay más inscripciones abiertas." : "No hay inscripciones abiertas.") : nearest ? "¿A cuál más vienes?" : "¿A cuál vienes?";

  return (
    <div className="ins-page">
      {member ? <h1>Hola, {member.displayName.trim().split(/\s+/)[0]}.</h1> : null}
      {problem ? <Problem>{LOGIN_PROBLEM_MESSAGES[problem]}</Problem> : null}

      {nearest ? (
        <section className="ins-yours" aria-label="Tus entradas">
          <NearestTicket ticket={nearest} today={todayInEcuador(now)} calendarHref={calendarHrefFor(nearest, now)} />
          {others.length > 0 ? (
            <>
              <h2>También tienes</h2>
              <TicketStubs tickets={others} />
            </>
          ) : null}
        </section>
      ) : null}

      {member ? <h2 className="ins-title">{title}</h2> : <h1>{title}</h1>}
      {toJoin.length > 0 ? <EventList events={toJoin} headings={member ? "h3" : "h2"} /> : null}

      {over.length > 0 ? (
        <section className="ins-more">
          <h2>Entradas agotadas o cerradas</h2>
          <ClosedList events={over} />
        </section>
      ) : null}
      {own.past.length > 0 ? (
        <section className="ins-more">
          <h2>Anteriores</h2>
          <PastTickets tickets={own.past} />
        </section>
      ) : null}

      <section className="ins-idea" data-ground="blue">
        <h2>¿No está la que buscas?</h2>
        <Button asChild>
          <Link href="/foro">Proponer una actividad</Link>
        </Button>
      </section>
    </div>
  );
}
