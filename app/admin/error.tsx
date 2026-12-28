"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";

interface AdminErrorProps {
  error: Error & { digest?: string };
  /** Asks the server for the page again; `reset` would only draw the same failed answer. */
  retry: () => void;
}

export default function AdminError({ error, retry }: AdminErrorProps) {
  // The digest ties this screen to the server log; the message and stack are never shown.
  useEffect(() => {
    console.error("Admin route error", error.digest);
    // A no-op while the browser SDK is not configured; scrubbed like every other event.
    Sentry.captureException(error);
  }, [error]);

  return (
    <div role="alert" className="ad-sheet mx-auto grid max-w-xl justify-items-center gap-4 py-10! text-center">
      <h1 className="font-display text-[clamp(1.75rem,2.3vw,2.5rem)] leading-[1.1]">Algo salió mal</h1>
      <p className="text-muted-foreground">No pudimos cargar esta página. Lo que guardaste sigue ahí.</p>
      {error.digest ? <p className="text-[0.9375rem] text-muted-foreground">Código: {error.digest}</p> : null}
      <Button onClick={retry}>Probar de nuevo</Button>
    </div>
  );
}
