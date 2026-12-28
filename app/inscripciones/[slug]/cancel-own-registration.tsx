"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { cancelEventRegistration } from "@/interface/event-registration/cancel-registration-action";

import { expectArrival } from "../_components/arrival";
import { PassGoogleButton } from "../_components/pass-google-button";
import { Problem } from "../_components/ticket-parts";

interface CancelOwnRegistrationProps {
  slug: string;
  /** Where the sign-in that comes back to this page starts; null when the Google login is not configured here. */
  signInHref: string | null;
}

/**
 * The person lets their own seat go (D7). Asking comes first: one press cannot delete a registration by accident, and
 * on a full event the seat may not come back. On success the ticket office takes the place of the ticket; a refusal is
 * said here, and a gone session (D5) offers the sign-in that returns to this page.
 */
export function CancelOwnRegistration({ slug, signInHref }: CancelOwnRegistrationProps) {
  const [isPending, startTransition] = useTransition();
  // "kept": they were asked and kept it, so the button that comes back takes the focus the answer had.
  const [asking, setAsking] = useState<"no" | "yes" | "kept">("no");
  const [error, setError] = useState<{ message: string; sessionExpired: boolean } | null>(null);

  function cancel() {
    setError(null);
    expectArrival("cancelled");
    startTransition(async () => {
      const result = await cancelEventRegistration(slug).catch((reason: unknown) => {
        expectArrival(null);
        throw reason;
      });

      if (result.error) {
        expectArrival(null);
        setError({ message: result.error, sessionExpired: result.sessionExpired === true });
        setAsking("no");
      }
    });
  }

  return (
    <>
      {asking === "yes" ? (
        <div className="ins-ask">
          <h2>¿Ya no puedes venir?</h2>
          <p>Tu entrada queda libre para otra persona y borramos tus datos de esta actividad. Si se llena, no podrás recuperarla.</p>
          <div className="ins-actions">
            <Button variant="danger" aria-disabled={isPending || undefined} onClick={isPending ? undefined : cancel}>
              {isPending ? "Cancelando…" : "Sí, cancelar mi entrada"}
            </Button>
            <Button variant="line" autoFocus disabled={isPending} onClick={() => setAsking("kept")}>
              No, conservarla
            </Button>
          </div>
        </div>
      ) : (
        <button type="button" className="ins-link is-quiet" autoFocus={asking === "kept"} onClick={() => setAsking("yes")}>
          Ya no puedo ir
        </button>
      )}
      {error ? <Problem>{error.message}</Problem> : null}
      {error?.sessionExpired && signInHref ? <PassGoogleButton href={signInHref}>Entrar con Google</PassGoogleButton> : null}
    </>
  );
}
