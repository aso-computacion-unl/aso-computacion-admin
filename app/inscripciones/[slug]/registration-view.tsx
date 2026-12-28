import type { EventRegistrationPage, OpenRegistrationEvent } from "@/interface/forum/event-registration-read";
import type { ForumLoginErrorCode } from "@/interface/forum/forum-login-errors";

import { CancelledNotice, TicketArrival } from "../_components/arrival";
import { LOGIN_PROBLEM_MESSAGES, registrationSignInHref } from "../_components/login-problems";
import { PassGoogleButton } from "../_components/pass-google-button";
import { CalendarLink, ClosedRegistration, OwnedTicket, PrivacyLink, Problem, TicketPass, type EventPhotoFacts } from "../_components/ticket-parts";
import { CancelOwnRegistration } from "./cancel-own-registration";
import { EventTicket, TicketOrder } from "./event-ticket";
import { OpenRegistrationForm } from "./open-registration-form";
import { RegisterButton } from "./register-button";

/** The form is not offered when its spam check cannot run on this page (operator misconfiguration, already logged). */
const UNAVAILABLE_MESSAGE = "La inscripción no está disponible en este momento. Inténtalo de nuevo en unos minutos.";

/** The UNL registration needs the Google login; where it is not configured, the page says so instead of offering a sign-in that ends in an error (S8). */
const LOGIN_UNAVAILABLE_MESSAGE = "La inscripción con cuenta UNL no está disponible en este momento. Inténtalo de nuevo más tarde.";

interface RegistrationViewProps {
  page: EventRegistrationPage;
  slug: string;
  photo: EventPhotoFacts;
  others: OpenRegistrationEvent[];
  /** Why the sign-in that brought the visitor back here failed (the `?error=` of the redirect), if it did. */
  problem?: ForumLoginErrorCode;
}

/** The event's page for what the server read: the person's ticket when they have one, or the ticket office with what the event's mode allows. */
export function RegistrationView({ page, slug, photo, others, problem }: RegistrationViewProps) {
  if (page.kind === "none") {
    return (
      <EventTicket event={page.event} photo={photo} others={others} onSale={null}>
        <h2>Solo llega.</h2>
        <p>Entrada libre: esta actividad no pide inscripción.{page.calendarHref ? " Guárdala para no olvidarte." : null}</p>
        {page.calendarHref ? <CalendarLink href={page.calendarHref} /> : null}
      </EventTicket>
    );
  }

  const { status, loginAvailable } = page;
  // The Google sign-in is the forum's (one identity for both); it brings the visitor back to this page.
  const signIn = loginAvailable ? registrationSignInHref(slug) : null;

  if (page.ticketName !== null) {
    return (
      <>
        <OwnedTicket
          title="Ya tienes tu entrada"
          calendarHref={page.calendarHref}
          pass={<TicketPass event={status.event} photo={photo} name={page.ticketName} />}
          quit={status.state === "closed" ? <p>Las inscripciones ya cerraron: si no puedes venir, escribe a la directiva de ASO.</p> : <CancelOwnRegistration slug={slug} signInHref={signIn} />}
        >
          <p>Llega y di tu nombre. {page.remindersOn ? "Unos días antes te enviaremos un recordatorio a tu correo." : "No enviamos correo de confirmación: tu entrada queda aquí."}</p>
        </OwnedTicket>
        <TicketArrival />
      </>
    );
  }

  const order = <TicketOrder status={status} />;

  if (page.kind === "open") {
    return (
      <EventTicket event={status.event} photo={photo} others={others} onSale={status.state === "open" && !page.captchaMisconfigured ? status : null}>
        <CancelledNotice />
        {page.captchaMisconfigured ? (
          <>
            {order}
            <p role="status">{UNAVAILABLE_MESSAGE}</p>
          </>
        ) : (
          /* Always the form: when it is full or closed it says so, unless this visitor just asked for the last seat. */
          <OpenRegistrationForm slug={slug} siteKey={page.siteKey} closed={status.state === "open" ? undefined : status.state} order={order} />
        )}
      </EventTicket>
    );
  }

  const { member } = page;

  return (
    <EventTicket event={status.event} photo={photo} others={others} onSale={status.state === "open" && (member || signIn) ? status : null}>
      <CancelledNotice />
      {status.state !== "open" ? (
        <ClosedRegistration state={status.state} />
      ) : member ? (
        <>
          {order}
          <RegisterButton slug={slug} signInHref={signIn} />
          <div className="ins-small">
            <p>
              A nombre de <b>{member.displayName}</b>
              {member.email ? <>, {member.email}</> : null}.{" "}
              {signIn ? (
                <a href={signIn} className="ins-inline">
                  Cambiar<span className="sr-only"> de cuenta</span>
                </a>
              ) : null}
            </p>
            <p>
              Solo guardamos tu nombre y tu correo. <PrivacyLink />
            </p>
          </div>
        </>
      ) : signIn === null ? (
        <>
          {order}
          <p role="status">{LOGIN_UNAVAILABLE_MESSAGE}</p>
        </>
      ) : (
        <>
          {order}
          {problem ? <Problem>{LOGIN_PROBLEM_MESSAGES[problem]}</Problem> : null}
          <PassGoogleButton href={signIn}>{problem ? "Intentar de nuevo" : "Continuar con Google"}</PassGoogleButton>
          <p className="ins-small">Con tu correo @unl.edu.ec.</p>
        </>
      )}
    </EventTicket>
  );
}
