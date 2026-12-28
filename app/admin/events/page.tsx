import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { EventListItemResult } from "@/application";
import { todayInLoja, formatEventDate } from "@/interface/admin/events/event-timeline";
import { eventViewPage, eventViewPath, eventViews, parseEventView, type EventView } from "@/interface/admin/events/event-views";
import { getAdminEventCounts, getAdminEvents } from "@/interface/admin/events/events-admin-read";
import { windowBadge } from "@/interface/admin/publication-window-badge";
import { pluralize } from "@/interface/admin/publication-summary";
import { listCriteria, listHref, parseListParams, showListTools } from "@/interface/admin/list-params";
import { parseStatusFilter } from "@/interface/admin/status-filter";

import { EmptyState } from "../_components/empty-state";
import { Stamp } from "../_components/timeline-parts";
import { WindowBadge } from "../_components/window-badge";
import { AreaTabs } from "../_components/area-tabs";
import { PageHeader } from "../_components/page-header";
import { SectionTitle } from "../_components/section-title";
import { BulkSelection } from "../_components/bulk-selection";
import { AddRow, ListRow } from "../_components/list-row";
import { ListSearch } from "../_components/list-search";
import { Pager } from "../_components/pager";
import { FilterEmpty, StatusFilter } from "../_components/status-filter";
import { EventDeleteButton } from "./_components/event-delete-button";
import { EventPublishedToggle } from "./_components/event-published-toggle";
import { EventViewTabs } from "./_components/event-view-tabs";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

const TYPE_LABELS: Record<string, string> = {
  taller: "Taller",
  charla: "Charla",
  evento: "Evento",
  comunidad: "Comunidad",
};

/** A group of the line: its name as a section heading with what it holds on the same line. */
function GroupTitle({ id, title, hint }: { id: string; title: string; hint: string }) {
  return (
    <div className="tl-group-title flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
      <SectionTitle id={id}>{title}</SectionTitle>
      <p className="text-sm text-mist">{hint}</p>
    </div>
  );
}

/** One event as a commit: date stamp, title, the joke message, what it is, and what can be done with it. */
function EventCommit({ event, when }: { event: EventListItemResult; when?: "next" }) {
  const typeLabel = event.type ? TYPE_LABELS[event.type] : undefined;

  return (
    <ListRow
      id={event.id}
      label={event.title}
      published={event.isPublished}
      when={when}
      lead={
        // The column is as wide as the longest date a stamp can show («20 ene 2027»), so the titles line up.
        <span className="font-mono text-xs min-[84rem]:min-w-[calc(11ch+1.5rem)]">
          <Stamp solid={when === "next"}>{formatEventDate(event.date, event.datePrecision)}</Stamp>
        </span>
      }
      toggle={<EventPublishedToggle eventId={event.id} title={event.title} isPublished={event.isPublished} />}
      editHref={`/admin/events/${event.id}/edit`}
      remove={<EventDeleteButton eventId={event.id} title={event.title} />}
    >
      <h3 className="text-lg leading-tight font-extrabold wrap-anywhere min-[84rem]:text-xl">
        <Link href={`/admin/events/${event.id}/edit`} className="rounded-xs underline-offset-4 hover:underline">
          {event.title}
        </Link>
      </h3>
      {event.commitMessage ? <p className="font-mono text-[0.8125rem] leading-snug wrap-anywhere text-foreground/72">$ {event.commitMessage}</p> : null}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[0.8125rem] text-mist">
        {typeLabel ? <span>{typeLabel}</span> : null}
        {event.registrationMode === "unl" || event.registrationMode === "open" ? <span className="text-foreground/80">Con inscripción</span> : null}
        <span className="inline-flex items-center gap-1.5">
          <Icon name="image" className="size-4" />
          {pluralize(event.photoCount, "foto", "fotos")}
        </span>
      </p>
      {event.description ? <p className="line-clamp-2 hidden text-sm text-mist md:block">{event.description}</p> : null}
      <WindowBadge badge={windowBadge(event, new Date())} />
    </ListRow>
  );
}

function Legend() {
  return (
    <ul aria-label="Cómo leer la línea" className="flex flex-wrap gap-x-6 gap-y-1.5 border-y border-border py-3.5 text-sm text-mist">
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="size-3 rounded-full bg-sky" />
        <span>Publicado<span className="hidden sm:inline">: ya está en el sitio</span></span>
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="size-3 rounded-full border-2 border-ink bg-bracket" />
        <span>Próximo<span className="hidden sm:inline">: publicado, aún no ocurre</span></span>
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="size-3 rounded-full border-2 border-dashed border-sky" />
        <span>Borrador<span className="hidden sm:inline">: solo lo ve la directiva</span></span>
      </li>
    </ul>
  );
}

interface EventsTimelineProps {
  view: EventView;
  drafts: EventListItemResult[];
  upcoming: EventListItemResult[];
  past: EventListItemResult[];
  /** False when the page has no upcoming events to show and no «Sin eventos próximos» to say. */
  showMainLine: boolean;
}

/** Próximos: the drafts' branch, then the upcoming ones on the main line. Pasados: the main line of what already happened. */
function EventsTimeline({ view, drafts, upcoming, past, showMainLine }: EventsTimelineProps) {
  if (view === "pasados") {
    return (
      <div className="tl mt-6">
        <div className="tl-trunk">
          <section aria-labelledby="h-past">
            <GroupTitle id="h-past" title="Pasados" hint="Publicados, del más reciente al más antiguo. Los que no tienen fecha van al final." />
            <ol className="tl-list">
              {past.map((event) => (
                <EventCommit key={event.id} event={event} />
              ))}
            </ol>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="tl mt-6">
      {drafts.length > 0 ? (
        <>
          <section className="tl-drafts" aria-labelledby="h-drafts">
            <GroupTitle id="h-drafts" title="Borradores" hint="Rama aparte. Al publicar, el evento se une a la línea principal." />
            <ol className="tl-list">
              {drafts.map((event) => (
                <EventCommit key={event.id} event={event} />
              ))}
            </ol>
          </section>
          {showMainLine ? (
            <div className="tl-bend" aria-hidden="true">
              <svg viewBox="0 0 56 40" preserveAspectRatio="none">
                <path d="M14 0C14 22 42 18 42 40" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
          ) : null}
        </>
      ) : null}

      {showMainLine ? (
        <div className="tl-trunk">
          <section aria-labelledby="h-upcoming">
            <GroupTitle id="h-upcoming" title="Próximos" hint="Publicados, todavía no ocurren; el más cercano primero." />
            {upcoming.length > 0 ? (
              <ol className="tl-list">
                {upcoming.map((event) => (
                  <EventCommit key={event.id} event={event} when="next" />
                ))}
              </ol>
            ) : (
              <p className="ml-(--lane) py-2 pb-3 text-mist">Sin eventos próximos. Publique un borrador para verlo aquí.</p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

/** A tab with nothing to show while the other one has rows: say so and point there. */
function ViewEmpty({ view, href }: { view: EventView; href: string }) {
  return (
    <p role="status" className="mt-8 max-w-xl text-mist">
      {view === "pasados" ? "Todavía no hay eventos pasados." : "No hay eventos próximos ni borradores."}{" "}
      <Link href={href} className="rounded-xs text-foreground underline underline-offset-4">
        {view === "pasados" ? "Ver los próximos" : "Ver los pasados"}
      </Link>
    </p>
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
  const [events, counts] = await Promise.all([getAdminEvents(listCriteria(filter, search)), getAdminEventCounts()]);
  const today = todayInLoja(new Date());
  const views = eventViews(events, today);
  const page = await eventViewPage(views[view], requestedPage);
  const onPage = new Set(page.items);
  const drafts = views.drafts.filter((event) => onPage.has(event));
  const upcoming = views.upcoming.filter((event) => onPage.has(event));
  const path = eventViewPath(LIST_PATH, view);
  const otherView = view === "pasados" ? "proximos" : "pasados";
  // Drafts have their own branch; with only drafts asked for, the main line has nothing to show. Otherwise it shows on a
  // page with upcoming events or, when the whole tab has none, after the last drafts, to say so.
  const showMainLine = filter !== "borradores" && (upcoming.length > 0 || (views.upcoming.length === 0 && page.page === page.pageCount));
  const total = counts.published + counts.draft;
  const tools = showListTools(total, { search, filter });

  return (
    <>
      <AreaTabs area="contenido" current="/admin/events" />
      <PageHeader
        title="Eventos"
        status={`main · ${pluralize(counts.published, "publicado", "publicados")} · ${pluralize(counts.draft, "borrador", "borradores")}`}
      />

      {counts.published + counts.draft === 0 ? (
        <EmptyState
          icon="events"
          action={
            <Button asChild>
              <Link href="/admin/events/new">
                <Icon name="plus" />
                Crear el primer evento
              </Link>
            </Button>
          }
        >
          Todavía no hay eventos. Cada evento es un commit en la historia de ASO: título, fecha y fotos.
        </EmptyState>
      ) : (
        <>
          {/* View tabs, status filter and search share one row, each as wide as its options; the wrapper owns the top margin they bring along. */}
          <div className="mt-6 flex flex-wrap items-center gap-4 [&>*]:mt-0!">
            <EventViewTabs path={LIST_PATH} current={view} counts={{ proximos: views.proximos.length, pasados: views.pasados.length }} filter={filter} search={search} />
            <StatusFilter path={path} current={filter} counts={counts} search={search} />
            {tools ? <ListSearch path={path} filter={filter} search={search} label="eventos" /> : null}
          </div>
          {events.length === 0 ? (
            <FilterEmpty path={path} filter={filter} noun="eventos" search={search} />
          ) : page.items.length === 0 ? (
            <ViewEmpty view={view} href={listHref(eventViewPath(LIST_PATH, otherView), { filter, search })} />
          ) : (
            <BulkSelection kind="event" enabled={tools} items={page.items.map((event) => ({ id: event.id, label: event.title }))}>
              <EventsTimeline view={view} drafts={drafts} upcoming={upcoming} past={page.items} showMainLine={showMainLine} />
              {tools ? null : <AddRow href="/admin/events/new">Agregar evento</AddRow>}
            </BulkSelection>
          )}
          <Pager path={path} filter={filter} search={search} page={page} />
          {page.items.length > 0 ? (
            <div className="mt-6">
              <Legend />
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
