"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";

import { ForumMessage } from "./_components/forum-message";

interface ForumErrorProps {
  error: Error & { digest?: string };
  /** Asks the server for the page again; `reset` would only draw the same failed answer. */
  retry: () => void;
}

export default function ForumError({ error, retry }: ForumErrorProps) {
  // The digest ties this screen to the server log; the message and stack are never shown.
  useEffect(() => {
    console.error("Forum route error", error.digest);
    // A no-op while the browser SDK is not configured; scrubbed like every other event.
    Sentry.captureException(error);
  }, [error]);

  return (
    <ForumMessage
      alert
      title="Algo salió mal."
      actions={
        <>
          <Button onClick={retry}>Reintentar</Button>
          <Button asChild variant="line" className="bg-paper hover:bg-pale">
            <Link href="/foro">Volver al foro</Link>
          </Button>
        </>
      }
    >
      <p>No pudimos cargar esta página. Lo que ya publicaste no se perdió. Inténtalo de nuevo en unos segundos.</p>
      {error.digest ? <p className="text-base">Código: {error.digest}</p> : null}
    </ForumMessage>
  );
}
