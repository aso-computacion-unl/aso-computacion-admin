import type { RegistrationOverviewRow } from "@/application";

import { STATE_LABELS } from "./registration-format";

const TONES = { open: "ok", full: "warn", closed: undefined } as const;

/** Whether an activity takes registrations, in words. */
export function RegistrationStateBadge({ state }: { state: RegistrationOverviewRow["state"] }) {
  return (
    <span className="ad-chip" data-tone={TONES[state]}>
      {STATE_LABELS[state]}
    </span>
  );
}
