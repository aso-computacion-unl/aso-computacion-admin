import type { RegistrationOverviewRow } from "@/application";
import { cn } from "@/lib/utils";

import { seatsLabel } from "../registrations/_components/registration-format";

const DAY = new Intl.DateTimeFormat("es-EC", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** The day of an activity as a tile. Decorative: the row says the date in words. */
export function DateTile({ date, precision }: { date: string | null; precision: "day" | "month" }) {
  const [, month, day] = (date ?? "").split("-");
  const name = MONTHS[Number(month) - 1];

  return (
    <span aria-hidden="true" className="ad-thumb ad-date">
      {name ? (
        <span>
          <b className="block">{precision === "month" ? name : Number(day)}</b>
          <small>{precision === "month" ? date?.slice(0, 4) : name}</small>
        </span>
      ) : (
        "?"
      )}
    </span>
  );
}

/** "Viernes, 28 de noviembre, 15:00. Laboratorio 2": when and where, in one line. */
export function whenAndWhere({ date, datePrecision, hora, lugar }: { date: string | null; datePrecision: "day" | "month"; hora?: string | null; lugar?: string | null }): string {
  const day = date === null ? "Sin fecha" : datePrecision === "month" ? `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}` : DAY.format(new Date(`${date}T12:00:00Z`));
  const when = [`${day.charAt(0).toUpperCase()}${day.slice(1)}`, hora].filter(Boolean).join(", ");

  return [when, lugar].filter(Boolean).join(". ");
}

/** How full an activity is: the number in words and, with a limit, the bar. */
export function Seats({ row, className }: { row: RegistrationOverviewRow; className?: string }) {
  return (
    <span className={cn("grid gap-1.5 text-base", className)}>
      <span>{seatsLabel(row)}</span>
      {row.capacity === null ? null : (
        <span aria-hidden="true" className="ad-seats">
          <i style={{ width: `${Math.min(100, (row.registered / row.capacity) * 100)}%` }} />
        </span>
      )}
    </span>
  );
}
