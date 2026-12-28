"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { registerForEvent } from "@/interface/forum/event-registration";

import { expectArrival } from "../_components/arrival";
import { PassGoogleButton } from "../_components/pass-google-button";
import { Problem } from "../_components/ticket-parts";

interface RegisterButtonProps {
  slug: string;
  /** Where the sign-in that comes back to this page starts; null when the Google login is not configured here. */
  signInHref: string | null;
}

/**
 * Gets the signed-in member their ticket, which takes the place of this page by itself. When the session is gone (D5)
 * the message is the registration's and, where the login works, the way back in is offered right under it: it returns
 * to this same event page.
 */
export function RegisterButton({ slug, signInHref }: RegisterButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<{ message: string; sessionExpired: boolean } | null>(null);

  function register() {
    setError(null);
    expectArrival("got");
    startTransition(async () => {
      const result = await registerForEvent(slug);

      if (result.error) {
        expectArrival(null);
        setError({ message: result.error, sessionExpired: result.sessionExpired === true });
      }
    });
  }

  return (
    <>
      <Button className="w-full" aria-disabled={isPending || undefined} onClick={isPending ? undefined : register}>
        {isPending ? "Un momento…" : "Conseguir entrada"}
      </Button>
      {error ? <Problem>{error.message}</Problem> : null}
      {error?.sessionExpired && signInHref ? <PassGoogleButton href={signInHref}>Entrar con Google</PassGoogleButton> : null}
    </>
  );
}
