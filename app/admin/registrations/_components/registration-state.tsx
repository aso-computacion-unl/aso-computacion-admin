import type { RegistrationOverviewRow } from "@/application";
import { cn } from "@/lib/utils";

import { STATE_LABELS, STATE_MARKS } from "./registration-format";

type RegistrationState = RegistrationOverviewRow["state"];

// Green only for open: red is kept for an event with no seats left.
const STATE_STYLES: Record<RegistrationState, string> = {
  open: "bg-success-tint text-success",
  full: "bg-tint-red text-on-tint-red",
  closed: "text-mist ring-1 ring-input ring-inset",
};

const METER_FILLS: Record<RegistrationState, string> = { open: "bg-sky", full: "bg-signal", closed: "bg-mist" };

/** Whether an event takes registrations: a mark and a word, so the state never rests on color alone. */
export function RegistrationStateBadge({ state }: { state: RegistrationState }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 px-2.5 font-mono text-xs font-semibold tracking-[0.02em] whitespace-nowrap", STATE_STYLES[state])}>
      <span aria-hidden="true">{STATE_MARKS[state]}</span>
      {STATE_LABELS[state]}
    </span>
  );
}

/** The seats as a bar. Decorative: the number beside it carries the fact. Without a limit it is a striped track. */
export function SeatsMeter({ row, className }: { row: RegistrationOverviewRow; className?: string }) {
  if (row.capacity === null) {
    return <span aria-hidden="true" className={cn("block h-2 rounded-full bg-[repeating-linear-gradient(90deg,var(--color-navy-deep)_0_6px,transparent_6px_10px)]", className)} />;
  }

  const filled = Math.min(100, (row.registered / row.capacity) * 100);

  return (
    <span aria-hidden="true" className={cn("block h-2 overflow-hidden rounded-full bg-navy-deep", className)}>
      <span className={cn("block h-full rounded-full", METER_FILLS[row.state])} style={{ width: `${filled}%` }} />
    </span>
  );
}
