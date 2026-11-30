import Link from "next/link";

import type { RegistrationOverviewRow } from "@/application";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { getAdminEventRegistrations } from "@/interface/admin/event-registrations/registrations-admin-read";
import { formatEventDate } from "@/interface/admin/events/event-timeline";

import { Panel } from "../../_components/form-layout";
import { SectionTitle } from "../../_components/section-title";
import { ExportLink, PeopleTable, PrivacyHint } from "./people-table";
import { RegistrationsEmptyState } from "./registrations-empty-state";
import { closing, MODE_LABELS } from "./registration-format";
import { RegistrationStateBadge, SeatsMeter } from "./registration-state";

type EventRegistrations = NonNullable<Awaited<ReturnType<typeof getAdminEventRegistrations>>>;

/** The seats of the event at a glance: how many are in, the bar, its state and, while it is open, what is left. */
function SeatsBand({ row }: { row: RegistrationOverviewRow }) {
  return (
    <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-control bg-navy px-4 py-3.5">
      <span className="font-display text-[1.75rem] leading-none font-extrabold font-stretch-[112%] tabular-nums">
        {row.registered}
        <small className="ml-1.5 font-sans text-sm font-semibold text-mist">{row.capacity === null ? "inscritos · sin límite" : `de ${row.capacity} cupos`}</small>
      </span>
      <SeatsMeter row={row} className="h-2.5" />
      <span className="flex flex-wrap items-center justify-end gap-2 text-sm font-[650]">
        <RegistrationStateBadge state={row.state} />
        {row.capacity !== null && row.state === "open" ? `Quedan ${row.capacity - row.registered}` : null}
      </span>
    </div>
  );
}

/** The selected event as a card: its facts, the actions the role has, its seats, and its people or why there are none. */
export function PeoplePane({ row, page }: { row: RegistrationOverviewRow; page: EventRegistrations }) {
  const { event, registrations, canManage, adminOrigin } = page;

  return (
    <Panel aria-labelledby="registrations-people" className="grid content-start md:p-6">
      <Link href="/admin/registrations" className="inline-flex min-h-11 items-center justify-self-start font-semibold text-mist hover:text-foreground xl:hidden">
        ← Eventos
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <SectionTitle id="registrations-people" className="font-display text-2xl leading-[1.2] font-extrabold wrap-anywhere">
            {row.title}
          </SectionTitle>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.8125rem] leading-[1.45] text-mist">
            <span>{formatEventDate(row.date, row.datePrecision)}</span>
            <span>{MODE_LABELS[row.mode]}</span>
            <span>Cierre: {closing(row)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button asChild variant="line">
            <Link href={`/admin/registrations/${event.id}/edit`}>
              <Icon name="sliders" className="size-4" />
              Configurar inscripción
            </Link>
          </Button>
          <Button asChild variant="quiet" size="sm">
            <Link href={`/admin/events/${event.id}/edit`}>Editar evento</Link>
          </Button>
        </div>
      </div>

      <SeatsBand row={row} />

      {registrations.length === 0 ? (
        <>
          {canManage ? (
            <div className="mt-5 flex justify-end">
              <ExportLink eventId={event.id} />
            </div>
          ) : null}
          <PrivacyHint canManage={canManage} />
          <RegistrationsEmptyState eventId={event.id} slug={event.slug} mode={event.registrationMode} isPublished={event.isPublished} adminOrigin={adminOrigin} />
        </>
      ) : (
        <PeopleTable eventId={event.id} title={row.title} registrations={registrations} canManage={canManage} />
      )}
    </Panel>
  );
}
