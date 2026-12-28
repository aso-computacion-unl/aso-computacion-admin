"use client";

import { useId, useState, useSyncExternalStore } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { installOffer, onInstallOfferChange, openInstallDialog } from "@/interface/pwa/install-offer";

/**
 * «Instalar la app», only when this browser can: Chromium opens its own dialog, and Safari on iPhone and iPad, which
 * has none, unfolds the steps. Nothing on the server, once installed or anywhere else.
 */
export function InstallApp({ className }: { className?: string }) {
  const offer = useSyncExternalStore(onInstallOfferChange, installOffer, () => null);
  const [open, setOpen] = useState(false);
  const stepsId = useId();

  if (offer === null) return null;

  const label = (
    <>
      <Icon name="install" />
      Instalar la app
    </>
  );

  if (offer === "dialog") {
    return (
      <Button variant="quiet" onClick={openInstallDialog} className={className}>
        {label}
      </Button>
    );
  }

  return (
    <>
      <Button variant="quiet" aria-expanded={open} aria-controls={stepsId} onClick={() => setOpen((current) => !current)} className={className}>
        {label}
      </Button>
      <p id={stepsId} hidden={!open} className="px-4.5 pb-2 text-sm leading-snug text-muted-foreground">
        Toca Compartir y luego «Agregar a inicio».
      </p>
    </>
  );
}
