import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { Label } from "@/components/ui/label";

/** A labelled control of the form with its error wired to it, so a screen reader reads them as one field. */
export function RegistrationField({ id, label, error, children }: { id: string; label: string; error?: string; children: (describedBy: string | undefined) => ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <Label htmlFor={id} className="text-base">
        {label}
      </Label>
      {children(error && `${id}-error`)}
      {error ? (
        <small id={`${id}-error`} role="alert" className="flex items-start gap-1.5 text-[0.9375rem] font-semibold text-danger">
          <Icon name="alert" className="mt-0.5 size-4.5" />
          {error}
        </small>
      ) : null}
    </div>
  );
}
