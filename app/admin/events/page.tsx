import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { EventListItemResult, RegistrationOverviewRow } from "@/application";
import { getAdminRegistrationOverview } from "@/interface/admin/event-registrations/registrations-overview-admin-read";
import { todayInLoja } from "@/interface/admin/events/event-timeline";
import { eventViewPage, eventViewPath, eventViews, parseEventView, type EventView } from "@/interface/admin/events/event-views";
import { getAdminEventCounts, getAdminEvents } from "@/interface/admin/events/events-admin-read";
import { windowBadge } from "@/interface/admin/publication-window-badge";
import { pluralize } from "@/interface/admin/publication-summary";
import { listCriteria, listHref, parseListParams, showListTools } from "@/interface/admin/list-params";
import { parseStatusFilter } from "@/interface/admin/status-filter";
import { requirePageSession } from "@/interface/auth/require-page-session";

import { EmptyState } from "../_components/empty-state";
import { WindowBadge } from "../_components/window-badge";
import { AreaHead } from "../_components/area-tabs";
import { DateTile, Seats, whenAndWhere } from "../_components/event-row-parts";
import { SectionTitle } from "../_components/section-title";
import { BulkSelection } from "../_components/bulk-selection";
import { ListRow } from "../_components/list-row";
import { ListSearch } from "../_components/list-search";
import { Pager } from "../_components/pager";
import { FilterEmpty, StatusFilter } from "../_components/status-filter";
import { EventDeleteButton } from "./_components/event-delete-button";
import { EventPublishedToggle } from "./_components/event-published-toggle";
import { EventViewTabs } from "./_components/event-view-tabs";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

const TYPE_LABELS: Record<string, string> = { taller: "Taller", charla: "Charla", evento: "Evento", comunidad: "Comunidad" };

/** One activity: its day, what it is, how full it is, whether it is public and what can be done with it. */
function EventRow({ event, seats, now }: { event: EventListItemResult; seats: RegistrationOverviewRow | undefined; now: Date }) {
  const facts = [event.type ? TYPE_LABELS[event.type] : undefined, event.photoCount === 0 ? "Sin fotos" : pluralize(event.photoCount, "foto", "fotos")];

  return (
    <ListRow
      id={event.id}
      label={event.title}
      lead={<DateTile date={event.date} precision={event.datePrecision} />}
      aside={seats ? <Seats row={seats} className="w-44" /> : null}
      toggle={<EventPublishedToggle eventId={event.id} title={event.title} isPublished={event.isPublished} />}
      action={
        seats ? (
          <Button asChild size="sm" variant="quiet" className="px-3.5 text-link">
            <Link href={`/admin/registrations?evento=${event.id}`}>
              Inscritos<span className="sr-only">: {event.title}</span>
            </Link>
          </Button>
        ) : null
      }
      editHref={`/admin/events/${event.id}/edit`}
      remove={<EventDeleteButton eventId={event.id} title={event.title} />}
    >
      <h3>
        <Link href={`/admin/events/${event.id}/edit`} className="underline-offset-4 hover:underline">
          {event.title}
        </Link>
      </h3>
      <p>{whenAndWhere(event)}</p>
      <p>{facts.filter(Boolean).join(". ")}</p>
      <WindowBadge badge={windowBadge(event, now)} />
    </ListRow>
  );
}

interface EventGroupProps {
  id: string;
  title: string;
  events: EventListItemResult[];
  seats: ReadonlyMap<string, RegistrationOverviewRow>;
  now: Date;
}

function EventGroup({ id, title, events, seats, now }: EventGroupProps) {
  if (events.length === 0) return null;

  return (
    <section aria-labelledby={id} className="grid gap-1 [&+&]:mt-5">
      <SectionTitle id={id} variant="label">
        {title}
      </SectionTitle>
      <ol className="ad-rows">
        {events.map((event) => (
          <EventRow key={event.id} event={event} seats={seats.get(event.id)} now={now} />
        ))}
      </ol>
    </section>
  );
}

/** A tab with nothing to show while the other one has rows: say so and point there. */
function ViewEmpty({ view, href }: { view: EventView; href: string }) {
  return (
    <EmptyState
      icon="calendar"
      action={
        <Link href={href} className="ad-link">
          {view === "pasados" ? "Ver lo que viene" : "Ver las que ya pasaron"}
        </Link>
      }
    >
      {view === "pasados" ? "Todavía no ha pasado ninguna." : "No hay actividades por venir."}
    </EmptyState>
  );
}

const LIST_PATH = "/admin/events";

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string | string[]; q?: string | string[]; pagina?: string | string[]; vista?: string | string[] }>;
}) {
  const params = await searchParams;
  const filter = parseStatusFilter(params.estado);
  const view = parseEventView(params.vista);
  const { search, page: requestedPage } = parseListParams(params);
  // The tabs split by date, which only `groupEvents` decides: the whole filtered list is read, split, then paged per tab.
  const [{ role }, events, counts, overview] = await Promise.all([requirePageSession(), getAdminEvents(listCriteria(filter, search)), getAdminEventCounts(), getAdminRegistrationOverview()]);
  const now = new Date();
  const today = todayInLoja(now);
  const seats = new Map([...overview.upcoming, ...overview.past].map((row) => [row.id, row]));
  const views = eventViews(events, today);
  const page = await eventViewPage(views[view], requestedPage);
  const onPage = new Set(page.items);
  const drafts = views.drafts.filter((event) => onPage.has(event));
  const upcoming = views.upcoming.filter((event) => onPage.has(event));
  const path = eventViewPath(LIST_PATH, view);
  const otherView = view === "pasados" ? "proximos" : "pasados";
  const total = counts.published + counts.draft;
  const tools = showListTools(total, { search, filter });

  return (
    <div className="ad-page">
      <AreaHead
        area="actividades"
        current="/admin/events"
        role={role}
        action={
          <Button asChild>
            <Link href="/admin/events/new">
              <Icon name="plus" />
              Crear una actividad
            </Link>
          </Button>
        }
      />

      <section className="ad-sheet">
        {total === 0 ? (
          <EmptyState icon="calendar">Todavía no hay actividades.</EmptyState>
        ) : (
          <>
            <div className="ad-bar">
              <EventViewTabs path={LIST_PATH} current={view} counts={{ proximos: views.proximos.length, pasados: views.pasados.length }} filter={filter} search={search} />
              <StatusFilter path={path} current={filter} counts={counts} search={search} quiet />
              {tools ? <ListSearch path={path} filter={filter} search={search} label="actividades" /> : null}
            </div>
            {events.length === 0 ? (
              <FilterEmpty path={path} filter={filter} search={search} />
            ) : page.items.length === 0 ? (
              <ViewEmpty view={view} href={listHref(eventViewPath(LIST_PATH, otherView), { filter, search })} />
            ) : (
              <BulkSelection kind="event" enabled={tools} items={page.items.map((event) => ({ id: event.id, label: event.title }))}>
                {view === "pasados" ? (
                  <EventGroup id="h-past" title="Ya pasaron" events={page.items} seats={seats} now={now} />
                ) : (
                  <>
                    <EventGroup id="h-drafts" title="Sin publicar" events={drafts} seats={seats} now={now} />
                    <EventGroup id="h-upcoming" title="Publicadas" events={upcoming} seats={seats} now={now} />
                  </>
                )}
              </BulkSelection>
            )}
            <Pager path={path} filter={filter} search={search} page={page} />
          </>
        )}
      </section>
    </div>
  );
}
