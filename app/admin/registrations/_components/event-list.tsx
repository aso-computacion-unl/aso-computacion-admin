import Link from "next/link";

import type { RegistrationOverviewRow } from "@/application";
import { Icon } from "@/components/icons";
import { formatEventDate } from "@/interface/admin/events/event-timeline";
import { pluralize } from "@/interface/admin/publication-summary";
import { groupByMonth } from "@/interface/event-registration/registration-months";
import { cn } from "@/lib/utils";

import { SectionTitle } from "../../_components/section-title";
import { EventMonthFilter } from "./event-month-filter";
import { NOT_PUBLIC_LABELS, seats, seatsSpoken } from "./registration-format";
import { RegistrationStateBadge, SeatsMeter } from "./registration-state";

const PANEL_PATH = "/admin/registrations";
const PAST_PATH = `${PANEL_PATH}?cuando=pasados`;

function EventLink({ row, selected }: { row: RegistrationOverviewRow; selected: boolean }) {
  return (
    <Link
      href={`${PANEL_PATH}?evento=${row.id}`}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "grid min-h-11 gap-2 rounded-control border border-transparent bg-card px-3.5 py-3 transition-colors duration-150 ease-out hover:bg-foreground/4",
        "aria-[current=true]:border-action aria-[current=true]:bg-tint-blue",
      )}
    >
      <span className="leading-[1.3] font-[650] wrap-anywhere">{row.title}</span>
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-sm text-mist">
        <span>{formatEventDate(row.date, row.datePrecision)}</span>
        <RegistrationStateBadge state={row.state} />
      </span>
      <span className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 text-[0.8125rem]">
        <span className="font-mono tabular-nums">
          <span aria-hidden="true">{seats(row)}</span>
          <span className="sr-only">{seatsSpoken(row)}</span>
        </span>
        <SeatsMeter row={row} />
      </span>
      {row.publication === "live" ? null : (
        <span className="inline-flex h-6 items-center justify-self-start rounded-xs bg-tint-navy px-2 font-mono text-xs font-semibold text-on-tint-navy">
          {NOT_PUBLIC_LABELS[row.publication]}: no está en el sitio
        </span>
      )}
    </Link>
  );
}

// The segmented look of the admin's list filters (StatusFilter, EventViewTabs), stretched to the pane's width.
function WhenTab({ href, label, count, active }: { href: string; label: string; count: number; active: boolean }) {
  return (
    <li className="flex-1">
      <Link
        href={href}
        aria-current={active ? "true" : undefined}
        className={cn(
          "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded px-4 text-sm font-semibold whitespace-nowrap text-mist",
          "transition-colors duration-150 ease-out hover:bg-foreground/6 hover:text-foreground",
          "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring aria-[current]:outline-on-action",
          "aria-[current=true]:bg-action aria-[current=true]:text-on-action",
        )}
      >
        {label}
        <span className="font-mono text-xs tabular-nums">{count}</span>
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
  const months = groups.flatMap((group) => (group.name === null ? [] : [{ key: group.key, label: `${group.name} · ${group.events.length}` }]));

  return (
    <nav aria-label="Eventos con inscripción" className="grid content-start gap-4">
      {/* The tabs show which group is listed; the heading names it for whoever moves by headings. */}
      <SectionTitle variant="label" className="sr-only">
        {showPast ? "Pasados" : "Próximos"}
      </SectionTitle>
      <ul aria-label="Cuándo" className="flex gap-[3px] rounded-segmented bg-field p-[3px] ring-1 ring-input ring-inset">
        <WhenTab href={PANEL_PATH} label="Próximos" count={upcoming.length} active={!showPast} />
        <WhenTab href={PAST_PATH} label="Pasados" count={past.length} active={showPast} />
      </ul>
      {rows.length === 0 ? (
        <p className="text-sm text-mist">{showPast ? "Ningún evento pasado." : "Ningún evento próximo."}</p>
      ) : (
        <EventMonthFilter
          months={months}
          items={rows.map((row) => ({ id: row.id, month: monthOf.get(row.id) ?? "", node: <EventLink row={row} selected={row.id === selectedId} /> }))}
        />
      )}
      {!showPast && past.length > 0 ? (
        <Link
          href={PAST_PATH}
          className="flex min-h-11 items-center justify-between rounded-control border border-dashed border-dash px-3.5 text-sm font-semibold text-mist transition-colors duration-150 ease-out hover:text-foreground"
        >
          {`Ver ${pluralize(past.length, "evento pasado", "eventos pasados")}`}
          <Icon name="right" className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
