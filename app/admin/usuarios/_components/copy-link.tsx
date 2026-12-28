"use client";

import { useState } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";

const COPY_FAILED = "No se pudo copiar. Selecciona el enlace y cópialo a mano.";

export function CopyLink({ link, label = "Enlace de invitación" }: { link: string; label?: string }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      // No clipboard (insecure context, denied permission): the link stays selectable below.
      setCopied("failed");
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <input
          readOnly
          value={link}
          aria-label={label}
          onFocus={(event) => event.currentTarget.select()}
          className="min-h-11 min-w-0 flex-1 basis-72 rounded-control bg-pale px-4"
        />
        <Button type="button" variant="line" size="sm" onClick={copy}>
          <Icon name={copied === "yes" ? "check" : "copy"} className="size-4" />
          {copied === "yes" ? "Enlace copiado" : "Copiar el enlace"}
        </Button>
      </div>
      <p aria-live="polite" className="text-danger empty:hidden">
        {copied === "failed" ? COPY_FAILED : null}
      </p>
    </div>
  );
}
