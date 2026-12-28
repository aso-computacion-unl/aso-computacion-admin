import Link from "next/link";

import type { RegistrationOverviewRow } from "@/application";
import { formatEventDate } from "@/interface/admin/events/event-timeline";
import { groupByMonth } from "@/interface/event-registration/registration-months";

import { Seats } from "../../_components/event-row-parts";
import { SectionTitle } from "../../_components/section-title";
import { EventMonthFilter } from "./event-month-filter";
import { NOT_PUBLIC_LABELS } from "./registration-format";
import { RegistrationStateBadge } from "./registration-state";

const PANEL_PATH = "/admin/registrations";
const PAST_PATH = `${PANEL_PATH}?cuando=pasados`;

function EventLink({ row, selected }: { row: RegistrationOverviewRow; selected: boolean }) {
  return (
    <Link href={`${PANEL_PATH}?evento=${row.id}`} aria-current={selected ? "true" : undefined} className="grid gap-1.5 rounded-[1.25rem] px-4 py-3.5 hover:bg-pale aria-[current=true]:bg-wash">
      <span className="leading-snug font-semibold wrap-anywhere">{row.title}</span>
      <span className="text-[0.9375rem] text-muted-foreground">{formatEventDate(row.date, row.datePrecision)}</span>
      <Seats row={row} className="text-[0.9375rem]" />
      {row.state === "open" ? null : (
        <span className="justify-self-start">
          <RegistrationStateBadge state={row.state} />
        </span>
      )}
      {row.publication === "live" ? null : (
        <span className="ad-chip justify-self-start" data-tone="warn">
          {NOT_PUBLIC_LABELS[row.publication]}
        </span>
      )}
    </Link>
  );
}

function WhenTab({ href, label, count, active }: { href: string; label: string; count: number; active: boolean }) {
  return (
    <li>
      <Link href={href} aria-current={active ? "true" : undefined}>
        {label} <small className="tabular-nums">{count}</small>
      </Link>
    </li>
  );
}

interface EventListProps {
  upcoming: RegistrationOverviewRow[];
  past: RegistrationOverviewRow[];
  /** Which group is listed: the past events, or the upcoming ones. */
  showPast: boolean;
  selectedId: string | undefined;
}

/**
 * The events that take registrations, one group at a time (upcoming or past), narrowed by month when the group spans
 * several. Each event is a real link, so choosing one works without scripts and can be shared.
 */
export function EventList({ upcoming, past, showPast, selectedId }: EventListProps) {
  const rows = showPast ? past : upcoming;
  const groups = groupByMonth(rows);
  const monthOf = new Map(groups.flatMap((group) => group.events.map((row) => [row.id, group.key] as const)));
  const months = groups.flatMap((group) => (group.name === null ? [] : [{ key: group.key, label: `${group.name} (${group.events.length})` }]));

  return (
    <nav aria-label="Eventos con inscripción" className="grid content-start gap-4">
      {/* The tabs show which group is listed; the heading names it for whoever moves by headings. */}
      <SectionTitle variant="label" className="sr-only">
        {showPast ? "Ya pasaron" : "Lo que viene"}
      </SectionTitle>
      <div className="overflow-x-auto [scrollbar-width:none]">
        <ul aria-label="Fechas" className="ad-pills">
          <WhenTab href={PANEL_PATH} label="Lo que viene" count={upcoming.length} active={!showPast} />
          <WhenTab href={PAST_PATH} label="Ya pasaron" count={past.length} active={showPast} />
        </ul>
      </div>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">{showPast ? "Todavía no ha pasado ninguna." : "No hay actividades por venir."}</p>
      ) : (
        <EventMonthFilter
          months={months}
          items={rows.map((row) => ({ id: row.id, month: monthOf.get(row.id) ?? "", node: <EventLink row={row} selected={row.id === selectedId} /> }))}
        />
      )}
    </nav>
  );
}
