/*
 * A list of events split by month, for the panel's registrations: the headings and the names of its month filter.
 * Built by hand (no ICU), like `formatEventDate`, so it reads the same in every runtime. No server-only imports.
 */

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"] as const;

/** The key of the group that holds the events without a date. */
export const UNDATED_KEY = "undated";

export interface MonthGroup<T> {
  /** "2026-11", or `UNDATED_KEY`. */
  key: string;
  /** The heading over the group: "Noviembre", "Noviembre 2026" when the list spans years, "Fecha por definir". */
  heading: string;
  /** The month in the filter, or null for the undated events, which have none. */
  name: string | null;
  events: T[];
}

const capitalize = (word: string) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;

/**
 * The events under one heading per month, in the order given (the list comes soonest first, undated last), with the
 * undated ones in a last group. The year joins the month names only when the dated events span more than one year.
 */
export function groupByMonth<T extends { date: string | null }>(events: readonly T[]): MonthGroup<T>[] {
  const byKey = new Map<string, T[]>();

  for (const event of events) {
    const key = event.date?.slice(0, 7) ?? UNDATED_KEY;
    const group = byKey.get(key);

    if (group) group.push(event);
    else byKey.set(key, [event]);
  }

  const years = new Set([...byKey.keys()].filter((key) => key !== UNDATED_KEY).map((key) => key.slice(0, 4)));
  const withYear = years.size > 1;
  const groups: MonthGroup<T>[] = [];

  for (const [key, grouped] of byKey) {
    const month = MONTHS[Number(key.slice(5, 7)) - 1];

    if (key === UNDATED_KEY || !month) continue;

    const year = key.slice(0, 4);
    const name = withYear ? `${capitalize(month)} ${year}` : capitalize(month);

    groups.push({ key, heading: name, name, events: grouped });
  }

  const undated = byKey.get(UNDATED_KEY);

  return undated ? [...groups, { key: UNDATED_KEY, heading: "Fecha por definir", name: null, events: undated }] : groups;
}
