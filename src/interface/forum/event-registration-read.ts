import type { ForumActor, OwnForumAccount } from "@/application";
import type { EventRegistrationStatus } from "@/application";
import type { OpenRegistrationEvent } from "@/application/event-registration/list-open-registration-events.use-case";
import type { OwnRegistration, OwnRegistrations } from "@/application/event-registration/list-own-registrations.use-case";
import { todayInEcuador } from "@/domain/calendar-date";
import { isEventOver } from "@/domain/event-registration-retention";
import { publicOrigin } from "@/infrastructure/auth/auth-config";
import { isForumEnabled } from "@/infrastructure/forum/forum-config";
import { turnstileSecretWithoutSiteKey, turnstileSiteKey } from "@/infrastructure/http/turnstile";
import { gmailConfig } from "@/infrastructure/mail/mail-config";
import { getEventRegistrationServices } from "@/interface/public/event-registration-container";

import { getForumServices } from "./forum-container";
import { getForumMember } from "./require-forum-member";

/**
 * The signed-in member as the ticket names them (S1): their public name with their own email, read like the header's
 * account, or null when it cannot be read; the ticket then shows the name alone.
 */
export type RegistrationMember = ForumActor & { email: string | null };

/** What the page says about the event, whatever way (if any) it takes registrations. */
export type EventFacts = EventRegistrationStatus["event"];

/** What both ways of registering share on the event's page. */
interface TakingRegistrations {
  status: EventRegistrationStatus;
  /** The name on the signed-in member's ticket, whichever way they registered; null without one, or once the event is closed and over. */
  ticketName: string | null;
  /** The Google login is configured on this server: only then is a sign-in offered. */
  loginAvailable: boolean;
  remindersOn: boolean;
  calendarHref: string | null;
}

/**
 * What `/inscripciones/[slug]` shows, by the event's registration mode. `calendarHref` is the public `.ics` of the
 * event, or null when there is nothing to add (no exact day, or the day already passed).
 */
export type EventRegistrationPage =
  /** The signed-in member, or null: the page then offers the Google login, or says the UNL registration is not available right now (S8). */
  | (TakingRegistrations & { kind: "unl"; member: RegistrationMember | null })
  /**
   * The public form: no session needed. `siteKey` is the Turnstile widget's public key, if configured.
   * `captchaMisconfigured`: the secret is set without a site key, so the server demands a token the page cannot
   * produce; the page shows the event but no form.
   */
  | (TakingRegistrations & { kind: "open"; siteKey: string | undefined; captchaMisconfigured: boolean })
  | { kind: "none"; event: EventFacts; calendarHref: string | null };

/** Whether a registered person will get a reminder: the mail is set up and there is an address to link to. The page promises it only then. */
function remindersAreOn(): boolean {
  return gmailConfig() !== null && publicOrigin(process.env.AUTH_URL) !== undefined;
}

/** The public `.ics` of an event, or null when there is nothing to add: no exact day, or the day already passed. */
export function calendarHrefFor(event: Pick<EventFacts, "slug" | "date" | "datePrecision">, now: Date): string | null {
  const upcoming = event.date !== null && event.datePrecision === "day" && event.date >= todayInEcuador(now);

  return upcoming ? `/api/public/events/${event.slug}/calendar.ics` : null;
}

/** The page of one public event, or null (a 404) when it does not exist or is not public right now. */
export async function getEventRegistrationPage(slug: string, now: Date = new Date()): Promise<EventRegistrationPage | null> {
  const services = getEventRegistrationServices();
  const member = await getForumMember();
  const status = await services.status.execute({ slug, now, memberId: member?.memberId });

  if (status) {
    const shared: TakingRegistrations = {
      status,
      // An event known only by its month stays open past it without a deadline: whoever is in keeps the ticket, and its way out.
      ticketName: status.state === "closed" && isEventOver(status.event, now) ? null : status.registeredName,
      loginAvailable: isForumEnabled(),
      remindersOn: remindersAreOn(),
      calendarHref: calendarHrefFor(status.event, now),
    };

    return status.mode === "unl"
      ? { ...shared, kind: "unl", member: member ? { ...member, email: await ownEmailOrNone(member.memberId) } : null }
      : { ...shared, kind: "open", siteKey: turnstileSiteKey(), captchaMisconfigured: turnstileSecretWithoutSiteKey() };
  }

  // No status: either the event is not public or it takes no registration. Only the second has a page.
  const event = await services.publicEvent.execute({ slug, now });

  if (event?.registrationMode !== "none") {
    return null;
  }

  const { slug: eventSlug, title, description, date, datePrecision, hora, lugar, para, highlights } = event;
  const facts: EventFacts = { slug: eventSlug, title, description, date, datePrecision, hora, lugar, para, highlights };

  return { kind: "none", event: facts, calendarHref: calendarHrefFor(facts, now) };
}

export type { OpenRegistrationEvent, OwnRegistration };

/**
 * The events the public `/inscripciones` list shows: every upcoming one, the ones to join first, full and closed last.
 * A failed read is not hidden: the page is the list, and an empty one would say that nothing is open.
 */
export async function getOpenRegistrationEvents(now: Date = new Date()): Promise<OpenRegistrationEvent[]> {
  return getEventRegistrationServices().openRegistrations.execute({ now });
}

/**
 * The active registrations of the member of this browser's own session, and only theirs: the member comes from the
 * verified `forum_session`, never from the caller. Without a session there is nothing to read.
 */
export async function getOwnRegistrations(now: Date = new Date()): Promise<OwnRegistrations> {
  const member = await getForumMember();

  return member ? getEventRegistrationServices().ownRegistrations.execute({ memberId: member.memberId, now }) : { upcoming: [], past: [] };
}

/** The photo that heads an event's page and its ticket, or null without one. */
export async function getEventCover(slug: string) {
  return getEventRegistrationServices().cover.execute({ slug });
}

/** What the header of the registrations offers this browser (S1, S2): the signed-in member's own account, or the sign-in when it can work. */
export interface RegistrationAccess {
  member: OwnForumAccount | null;
  /** The forum's Google sign-in is configured on this server; without it the header offers none. */
  loginAvailable: boolean;
}

/**
 * The account is an extra of the header, never a condition of the pages under it: when it cannot be read (the database
 * fails), the browser is shown as a visitor and the list and the forms still render. Nothing here grants access; every
 * registration action runs its own guard.
 */
export async function getRegistrationAccess(): Promise<RegistrationAccess> {
  return { member: await ownAccountOrNone(), loginAvailable: isForumEnabled() };
}

/** Like the header's account: an extra of the stub, so a failed read only leaves the public name to show. */
async function ownEmailOrNone(memberId: string): Promise<string | null> {
  try {
    return (await getForumServices().ownAccount.execute({ memberId }))?.email ?? null;
  } catch {
    console.error("Could not read the forum account for the registration stub.");

    return null;
  }
}

async function ownAccountOrNone(): Promise<OwnForumAccount | null> {
  try {
    const actor = await getForumMember();

    return actor ? await getForumServices().ownAccount.execute({ memberId: actor.memberId }) : null;
  } catch {
    console.error("Could not read the forum account for the header of the registrations.");

    return null;
  }
}
