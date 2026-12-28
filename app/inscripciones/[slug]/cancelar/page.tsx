import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { openRegistrationCancelToken } from "@/infrastructure/registration/registration-cancel-token";
import { RegistrationConfirmSecretError } from "@/infrastructure/registration/registration-confirm-token";
import { cancelOutcomeMessage } from "@/interface/event-registration/cancel-registration";
import { getCancelRegistrationPage } from "@/interface/event-registration/cancel-registration-read";

import { OtherActivities, Sheet } from "../../_components/ticket-parts";
import { CancelRegistration } from "./cancel-registration";
import { CancelResult } from "./cancel-result";

// Reads the live seat count and the token: never prerendered.
export const dynamic = "force-dynamic";

// The address carries the token: keep it out of search results and out of the Referer of anything the page links to.
export const metadata: Metadata = { title: "Cancelar inscripción", robots: { index: false }, referrer: "no-referrer" };

/**
 * Where the cancellation link of the confirmation and reminder emails lands (D7). Opening it only shows the event and a
 * button: the registration is deleted when the person presses it (a POST), never by the GET, because mail scanners and
 * link previews open every link. A closed registration says so instead of offering a button that can only be refused;
 * an event that is not public says it is not available for a link that is ours, and stays a 404 for a bad token.
 */
export default async function CancelRegistrationPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ token?: string | string[] }> }) {
  const { slug } = await params;
  const { token } = await searchParams;
  const page = await getCancelRegistrationPage(slug);
  const value = typeof token === "string" ? token : undefined;
  // Without a usable secret no link can be checked: say the service is down, not that the link is bad (S3).
  const checked = await openRegistrationCancelToken(value).catch((error: unknown) => {
    if (error instanceof RegistrationConfirmSecretError) return { status: "unavailable" as const };
    throw error;
  });
  const eventHref = `/inscripciones/${slug}`;

  if (!page) {
    // Nothing says an unknown event ever existed to someone without a link of ours.
    if (checked.status === "invalid") notFound();

    const gone = cancelOutcomeMessage({ kind: "not_found" });

    return (
      <Sheet title={`${gone.title}.`} actions={<OtherActivities />}>
        <p>{gone.detail}</p>
      </Sheet>
    );
  }

  // The button only where the POST would act: not for a link of another event, nor once registration closed (S4).
  const message =
    checked.status !== "valid"
      ? cancelOutcomeMessage({ kind: checked.status })
      : checked.claims.eventId !== page.eventId
        ? cancelOutcomeMessage({ kind: "invalid" })
        : page.closed
          ? cancelOutcomeMessage({ kind: "closed" })
          : null;

  return message ? <CancelResult message={message} eventHref={eventHref} /> : <CancelRegistration slug={slug} token={value!} title={page.event.title} eventHref={eventHref} />;
}
