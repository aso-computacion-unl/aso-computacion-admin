import type { RegistrationOverviewRow } from "@/application";

const WHEN = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" });

export const MODE_LABELS = { unl: "Solo estudiantes UNL", open: "Cualquier persona" } as const;
export const STATE_LABELS = { open: "Inscripciones abiertas", full: "Entradas agotadas", closed: "Inscripciones cerradas" } as const;
// A live event shows nothing: the note only says why an event with registrants is not on the landing right now.
export const NOT_PUBLIC_LABELS = { draft: "Sin publicar", scheduled: "Programado", expired: "Retirado" } as const;

export function formatWhen(date: Date): string {
  return WHEN.format(date);
}

/** "24 de 40 inscritos", or "24 inscritos" without a limit. */
export function seatsLabel({ registered, capacity }: Pick<RegistrationOverviewRow, "registered" | "capacity">): string {
  if (capacity !== null) return `${registered} de ${capacity} inscritos`;

  return registered === 1 ? "1 inscrito" : `${registered} inscritos`;
}

/** When registration ends: the deadline, or what the event itself decides (its day, its month, or never when it has no date). */
export function closing(row: RegistrationOverviewRow): string {
  // "p. m." never breaks across two lines.
  if (row.deadline) return WHEN.format(row.deadline).replace(/\s([ap])\. m\./, "\u00a0$1.\u00a0m.");
  if (row.date === null) return "sin fecha";

  return row.datePrecision === "month" ? "al terminar el mes" : "con el día";
}

/** The event the screen opens on: the nearest upcoming one that still takes registrations, else the first of the list. */
export function defaultEvent(upcoming: RegistrationOverviewRow[], past: RegistrationOverviewRow[]): RegistrationOverviewRow | undefined {
  return upcoming.find((row) => row.state === "open") ?? upcoming[0] ?? past[0];
}
