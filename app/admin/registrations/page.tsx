import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getAdminEventRegistrations } from "@/interface/admin/event-registrations/registrations-admin-read";
import { getAdminRegistrationOverview } from "@/interface/admin/event-registrations/registrations-overview-admin-read";
import { registrationsPanelPath, SAVED_FLAG } from "@/interface/admin/event-registrations/saved-flag";
import { pluralize } from "@/interface/admin/publication-summary";
import { cn } from "@/lib/utils";

import { EmptyState } from "../_components/empty-state";
import { PageFrame } from "../_components/form-layout";
import { PageHeader } from "../_components/page-header";
import { EventList } from "./_components/event-list";
import { PeoplePane } from "./_components/people-pane";
import { defaultEvent } from "./_components/registration-format";
import { RegistrationSavedArrival } from "./_components/registration-saved-arrival";

// Counts and personal data that change with every registration: never prerendered.
export const dynamic = "force-dynamic";

const NEW_PATH = "/admin/registrations/new";

// Below `xl` the two panes are two screens: the events first, the people once one is chosen.
const ONLY_ON_WIDE = "max-xl:hidden";

interface RegistrationsPageProps {
  searchParams: Promise<{ evento?: string | string[]; cuando?: string | string[]; [SAVED_FLAG]?: string | string[] }>;
}

export default async function RegistrationsPage({ searchParams }: RegistrationsPageProps) {
  const { evento, cuando, [SAVED_FLAG]: saved } = await searchParams;
  const { upcoming, past } = await getAdminRegistrationOverview();
  const rows = [...upcoming, ...past];
  const registered = rows.reduce((total, row) => total + row.registered, 0);
  // An id that is not in the list (a stale link, an event that stopped taking registrations) is the same as none.
  const chosen = typeof evento === "string" ? rows.find((row) => row.id === evento) : undefined;
  // The list shows one group: the chosen event's own, else the past events when asked or when nothing is ahead.
  const showPast = chosen ? past.includes(chosen) : cuando === "pasados" || upcoming.length === 0;
  const selected = chosen ?? (showPast ? past[0] : defaultEvent(upcoming, past));
  const page = selected ? await getAdminEventRegistrations(selected.id) : null;
  const arrival =
    saved === "1" && chosen ? { message: "Inscripción creada.", path: registrationsPanelPath(chosen.id) } : null;

  return (
    <PageFrame>
      <PageHeader
        title="Inscripciones"
        status={`${pluralize(upcoming.length, "próximo", "próximos")} · ${pluralize(registered, "inscrito", "inscritos")} · ${pluralize(past.length, "pasado", "pasados")}`}
        action={
          <Button asChild>
            <Link href={NEW_PATH}>
              <Icon name="plus" />
              Crear inscripción
            </Link>
          </Button>
        }
      />
      {arrival ? <RegistrationSavedArrival {...arrival} /> : null}

      {rows.length === 0 ? (
        <EmptyState
          icon="events"
          action={
            <Button asChild variant="line">
              <Link href={NEW_PATH}>Crear inscripción</Link>
            </Button>
          }
        >
          Ningún evento pide inscripción todavía. Cree un evento con su inscripción.
        </EmptyState>
      ) : (
        <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:items-start">
          <div data-pane="events" className={cn(chosen && ONLY_ON_WIDE)}>
            <EventList upcoming={upcoming} past={past} showPast={showPast} selectedId={selected?.id} />
          </div>
          <div data-pane="people" className={cn(!chosen && ONLY_ON_WIDE)}>
            {selected && page ? <PeoplePane row={selected} page={page} /> : null}
          </div>
        </div>
      )}
    </PageFrame>
  );
}
