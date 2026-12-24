"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";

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
    <div role="alert" className="mx-auto grid max-w-xl justify-items-center gap-4 py-10 text-center md:py-16">
      {/* Ink, not red: the registrations say an error with an icon and words (inscripciones.css). */}
      <span aria-hidden="true" className="grid size-12 place-items-center rounded bg-muted text-foreground">
        <Icon name="alert" className="size-6" />
      </span>
      <h1 className="text-[clamp(1.5rem,3.2vw,2rem)] leading-[1.2] font-bold font-stretch-[106%] tracking-tight text-balance">Algo salió mal</h1>
      <p className="text-mist">No pudimos cargar esta página. Si ya se había inscrito, su inscripción no se perdió. Intente nuevamente en unos segundos.</p>
      {error.digest ? <p className="font-mono text-[0.8125rem] text-mist">Código: {error.digest}</p> : null}
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={retry}>Reintentar</Button>
        <Button asChild variant="line">
          <Link href="/inscripciones">Ver las inscripciones abiertas</Link>
        </Button>
      </div>
    </div>
  );
}
