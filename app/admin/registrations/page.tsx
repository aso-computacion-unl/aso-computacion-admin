import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getAdminEventRegistrations } from "@/interface/admin/event-registrations/registrations-admin-read";
import { getAdminRegistrationOverview } from "@/interface/admin/event-registrations/registrations-overview-admin-read";
import { registrationsPanelPath, SAVED_FLAG } from "@/interface/admin/event-registrations/saved-flag";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { cn } from "@/lib/utils";

import { AreaHead } from "../_components/area-tabs";
import { EmptyState } from "../_components/empty-state";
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
  const [{ role }, { upcoming, past }] = await Promise.all([requirePageSession(), getAdminRegistrationOverview()]);
  const rows = [...upcoming, ...past];
  // An id that is not in the list (a stale link, an event that stopped taking registrations) is the same as none.
  const chosen = typeof evento === "string" ? rows.find((row) => row.id === evento) : undefined;
  // The list shows one group: the chosen event's own, else the past events when asked or when nothing is ahead.
  const showPast = chosen ? past.includes(chosen) : cuando === "pasados" || upcoming.length === 0;
  const selected = chosen ?? (showPast ? past[0] : defaultEvent(upcoming, past));
  const page = selected ? await getAdminEventRegistrations(selected.id) : null;
  const arrival =
    saved === "1" && chosen ? { message: "Actividad creada.", path: registrationsPanelPath(chosen.id) } : null;

  return (
    <div className="ad-page">
      <AreaHead
        area="actividades"
        current="/admin/registrations"
        role={role}
        action={
          <Button asChild>
            <Link href={NEW_PATH}>
              <Icon name="plus" />
              Crear con inscripción
            </Link>
          </Button>
        }
      />
      {arrival ? <RegistrationSavedArrival {...arrival} /> : null}

      {rows.length === 0 ? (
        <section className="ad-sheet">
          <EmptyState icon="users">Ninguna actividad pide inscripción todavía.</EmptyState>
        </section>
      ) : (
        <div className="ad-beside is-first">
          <div data-pane="events" className={cn("ad-sheet", chosen && ONLY_ON_WIDE)}>
            <EventList upcoming={upcoming} past={past} showPast={showPast} selectedId={selected?.id} />
          </div>
          <div data-pane="people" className={cn("min-w-0", !chosen && ONLY_ON_WIDE)}>
            {selected && page ? <PeoplePane row={selected} page={page} /> : null}
          </div>
        </div>
      )}
    </div>
  );
}
