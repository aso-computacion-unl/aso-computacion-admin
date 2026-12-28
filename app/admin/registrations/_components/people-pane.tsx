import Link from "next/link";

import type { RegistrationOverviewRow } from "@/application";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { getAdminEventRegistrations } from "@/interface/admin/event-registrations/registrations-admin-read";
import { formatEventDate } from "@/interface/admin/events/event-timeline";
import { registrationPageUrl } from "@/interface/public/public-event-extras";

import { Seats } from "../../_components/event-row-parts";
import { SectionTitle } from "../../_components/section-title";
import { ExportLink, PeopleTable, PrivacyHint } from "./people-table";
import { RegistrationsEmptyState } from "./registrations-empty-state";
import { closing, MODE_LABELS } from "./registration-format";
import { RegistrationStateBadge } from "./registration-state";

type EventRegistrations = NonNullable<Awaited<ReturnType<typeof getAdminEventRegistrations>>>;

/** The selected activity: its facts, how full it is, what the role can do, and its people or why there are none. */
export function PeoplePane({ row, page }: { row: RegistrationOverviewRow; page: EventRegistrations }) {
  const { event, registrations, canManage, adminOrigin } = page;

  return (
    <section aria-labelledby="registrations-people" className="ad-sheet grid grid-cols-[minmax(0,1fr)] content-start gap-5">
      <Link href="/admin/registrations" className="ad-link -mb-3 justify-self-start xl:hidden">
        <Icon name="left" className="size-4.5" />
        Todas las actividades
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-[1_1_20rem]">
          <SectionTitle id="registrations-people" className="text-[clamp(1.5rem,1.9vw,2rem)] wrap-anywhere">
            {row.title}
          </SectionTitle>
          <p className="mt-1.5 text-muted-foreground">
            {formatEventDate(row.date, row.datePrecision)}. {MODE_LABELS[row.mode]}. Cierra: {closing(row)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="line" size="sm">
            <Link href={`/admin/registrations/${event.id}/edit`}>Cambiar cupos y cierre</Link>
          </Button>
          <Button asChild variant="quiet" size="sm">
            <Link href={`/admin/events/${event.id}/edit`}>Editar actividad</Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Seats row={row} className="w-full text-[1.1875rem] font-semibold sm:w-72" />
        <RegistrationStateBadge state={row.state} />
      </div>

      {registrations.length === 0 ? (
        <>
          <RegistrationsEmptyState eventId={event.id} slug={event.slug} mode={event.registrationMode} isPublished={event.isPublished} adminOrigin={adminOrigin} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {canManage ? <ExportLink eventId={event.id} /> : null}
            <PrivacyHint canManage={canManage} />
          </div>
        </>
      ) : (
        <PeopleTable eventId={event.id} title={row.title} registrations={registrations} canManage={canManage} link={event.isPublished ? (registrationPageUrl(event.slug, adminOrigin) ?? undefined) : undefined} />
      )}
    </section>
  );
}
