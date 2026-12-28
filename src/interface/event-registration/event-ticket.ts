/*
 * What the sign-ups say about an event's date, deadline and seats. Built by hand (no ICU), like `formatEventDate`, so
 * the pages read the same in every runtime. No server-only imports.
 */

import type { RegistrationState } from "@/domain/event-registration";
import { formatEventDate } from "@/interface/admin/events/event-timeline";

import { eventWhen } from "./registration-emails";

const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
const DAY_MS = 86_400_000;

/** Ecuador has no daylight saving time: its offset to UTC is a constant (the public API's dates say `-05:00` too). */
const ECUADOR_OFFSET_MS = -5 * 3_600_000;

type DatePrecision = "day" | "month";

export interface TicketDate {
  /** "Sábado": only for an exact day. */
  weekday: string | null;
  /** The big figure: the day, or the month when the event has no exact day. */
  main: string;
  /** Beside it: the month, or the year. */
  sub: string;
  /** The whole date in words ("sábado 28 de noviembre de 2026"). */
  label: string;
  /** The machine-readable value for `<time datetime>`. */
  iso: string;
}

/** The date of an event as its rows and tickets show it, or null while it has none. */
export function ticketDate(date: string | null, precision: DatePrecision = "day"): TicketDate | null {
  const match = date === null ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (date === null || !match) return null;

  const [month, year] = formatEventDate(date, "month").split(" ") as [string, string];
  const label = eventWhen({ date, datePrecision: precision, hora: null });

  if (precision === "month") return { weekday: null, main: month, sub: year, label, iso: date.slice(0, 7) };

  return { weekday: WEEKDAYS[new Date(date).getUTCDay()]!, main: String(Number(match[3])), sub: month, label, iso: date };
}

/** "Sábado, 09:00 - 11:00": the weekday and the hour, whichever the event has; empty with neither. */
export function dayAndTime(event: { date: string | null; datePrecision: DatePrecision; hora: string | null }): string {
  return [ticketDate(event.date, event.datePrecision)?.weekday, event.hora].filter(Boolean).join(", ");
}

/** How far away the day is, as one would say it; null without an exact day still to come. `today` is YYYY-MM-DD. */
export function countdown(event: { date: string | null; datePrecision: DatePrecision }, today: string): string | null {
  if (event.date === null || event.datePrecision !== "day" || event.date < today) return null;

  const days = Math.round((Date.parse(event.date) - Date.parse(today)) / DAY_MS);

  if (days === 0) return "Es hoy";

  return days === 1 ? "Es mañana" : `Faltan ${days} días`;
}

/** "18 nov 2026, 18:00": the deadline in Ecuador's time, where the event and its students are. */
export function deadlineLabel(deadline: Date): string {
  const local = new Date(deadline.getTime() + ECUADOR_OFFSET_MS);
  const day = local.toISOString().slice(0, 10);
  const time = local.toISOString().slice(11, 16);

  return `${formatEventDate(day)}, ${time}`;
}

/** The seats of an event in a few words. `seatsLeft` is null for an event without a limit. */
export function seatsText({ state, seatsLeft }: { state: RegistrationState | "free"; seatsLeft: number | null }): string {
  if (state === "free") return "Entrada libre";
  if (state === "closed") return "Inscripciones cerradas";
  if (state === "full") return "Se llenó";
  if (seatsLeft === null) return "Sin límite de cupos";

  return seatsLeft === 1 ? "Queda 1 cupo" : `Quedan ${seatsLeft} cupos`;
}
