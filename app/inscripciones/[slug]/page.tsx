import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getEventCover, getEventRegistrationPage, getOpenRegistrationEvents, getOwnRegistrations } from "@/interface/forum/event-registration-read";
import { parseForumLoginError } from "@/interface/forum/forum-login-errors";

import { RegistrationView } from "./registration-view";

// Reads the session cookie and the live seat count: never prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Evento e inscripción", robots: { index: false } };

/** How many of the other events the page offers under its own. */
const OTHERS_SHOWN = 3;

type Param = string | string[] | undefined;

export default async function EventRegistrationPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: Param }> }) {
  const [{ slug }, { error }] = await Promise.all([params, searchParams]);
  const page = await getEventRegistrationPage(slug);

  if (!page) notFound();

  const [photo, listed, own] = await Promise.all([getEventCover(slug), getOpenRegistrationEvents(), getOwnRegistrations()]);
  const taken = new Set([slug, ...own.upcoming.map((ticket) => ticket.slug)]);
  const others = listed.filter((event) => event.state === "open" && !taken.has(event.slug)).slice(0, OTHERS_SHOWN);

  // A sign-in that failed comes back here with its code (`?error=`); anything else is ignored.
  return <RegistrationView page={page} slug={slug} photo={photo} others={others} problem={parseForumLoginError(error)} />;
}
