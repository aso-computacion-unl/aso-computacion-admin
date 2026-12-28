import Link from "next/link";

import { EVENT_VIEWS, eventViewPath, type EventView } from "@/interface/admin/events/event-views";
import { listHref } from "@/interface/admin/list-params";
import type { StatusFilter } from "@/interface/admin/status-filter";

const LABELS: Record<EventView, string> = { proximos: "Lo que viene", pasados: "Ya pasaron" };

interface EventViewTabsProps {
  path: string;
  current: EventView;
  /** Rows of each tab under the filter and search in force. */
  counts: Record<EventView, number>;
  filter: StatusFilter;
  search: string;
}

/** Lo que viene / Ya pasaron, as links: each keeps the status filter and the search, and starts at the first page. */
export function EventViewTabs({ path, current, counts, filter, search }: EventViewTabsProps) {
  return (
    <nav aria-label="Fechas" className="max-w-full overflow-x-auto [scrollbar-width:none]">
      <ul className="ad-pills">
        {EVENT_VIEWS.map((view) => (
          <li key={view}>
            <Link href={listHref(eventViewPath(path, view), { filter, search })} aria-current={view === current ? "true" : undefined}>
              {LABELS[view]} <small className="tabular-nums">{counts[view]}</small>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
