"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";

import { ScreenMessage } from "./_components/ticket-parts";

interface RegistrationErrorProps {
  error: Error & { digest?: string };
  /** Asks the server for the page again; `reset` would only draw the same failed answer. */
  retry: () => void;
}

export default function RegistrationError({ error, retry }: RegistrationErrorProps) {
  // The digest ties this screen to the server log; the message and stack are never shown.
  useEffect(() => {
    console.error("Registrations route error", error.digest);
    // A no-op while the browser SDK is not configured; scrubbed like every other event.
    Sentry.captureException(error);
  }, [error]);

  return (
    <ScreenMessage
      alert
      title="Algo salió mal."
      actions={
        <>
          <Button onClick={retry}>Reintentar</Button>
          <Button asChild variant="line" className="bg-paper hover:bg-pale">
            <Link href="/inscripciones">Ver las actividades</Link>
          </Button>
        </>
      }
    >
      <p>No pudimos cargar esta página. Si ya tenías tu entrada, sigue siendo tuya. Inténtalo de nuevo en unos segundos.</p>
      {error.digest ? <p className="text-base">Código: {error.digest}</p> : null}
    </ScreenMessage>
  );
}
