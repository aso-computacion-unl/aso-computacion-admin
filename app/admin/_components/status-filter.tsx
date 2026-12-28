import Link from "next/link";

import type { PublicationCounts } from "@/application";
import { listHref } from "@/interface/admin/list-params";
import { STATUS_FILTERS, type StatusFilter as Filter } from "@/interface/admin/status-filter";
import { cn } from "@/lib/utils";

const LABELS: Record<Filter, string> = { todos: "Todas", publicados: "Publicadas", borradores: "Borradores" };

function countFor(filter: Filter, counts: PublicationCounts): number {
  if (filter === "publicados") return counts.published;
  if (filter === "borradores") return counts.draft;

  return counts.published + counts.draft;
}

interface StatusFilterProps {
  /** The list's own path: each option is a link to it with `?estado=`, so the server does the filtering. */
  path: string;
  current: Filter;
  counts: PublicationCounts;
  /** The search in force: every option keeps it, and drops the page (a new filter starts at the first one). */
  search?: string;
  /** Beside another row of pills (the dates of the activities) this one is the quiet of the two. */
  quiet?: boolean;
}

/** The state of what a list shows, as pills with their counts. On a phone the row scrolls sideways inside its own box. */
export function StatusFilter({ path, current, counts, search = "", quiet = false }: StatusFilterProps) {
  return (
    <nav aria-label="Filtrar por estado" className="max-w-full overflow-x-auto [scrollbar-width:none]">
      <ul className={cn("ad-pills", quiet && "is-quiet")}>
        {STATUS_FILTERS.map((filter) => (
          <li key={filter}>
            <Link href={listHref(path, { filter, search })} aria-current={filter === current ? "true" : undefined}>
              {LABELS[filter]} <small className="tabular-nums">{countFor(filter, counts)}</small>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** What a filtered or searched list says when nothing matches, with the way back. */
export function FilterEmpty({ path, filter, search = "" }: { path: string; filter: Filter; search?: string }) {
  const state = filter === "publicados" ? "Nada publicado" : filter === "borradores" ? "Ningún borrador" : "Nada";

  return (
    <div role="status" className="grid justify-items-start gap-1 rounded-[1.25rem] bg-pale p-6 md:p-11">
      <p className="text-[1.3125rem] font-semibold tracking-[-0.02em] wrap-anywhere">{search === "" ? `${state}.` : `${state} con «${search}».`}</p>
      <Link href={search === "" ? path : listHref(path, { filter })} className="ad-link">
        {search === "" ? "Ver todo" : "Quitar la búsqueda"}
      </Link>
    </div>
  );
}
