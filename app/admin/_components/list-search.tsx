import Link from "next/link";

import { Icon } from "@/components/icons";
import { listHref, SEARCH_MAX_LENGTH } from "@/interface/admin/list-params";
import type { StatusFilter } from "@/interface/admin/status-filter";

interface ListSearchProps {
  /**
   * The list's own path: the form is a plain GET to it, so a search is a URL anyone can share and it works without
   * scripts. Params it carries (the dates of the activities, `?vista=`) are sent along as hidden fields.
   */
  path: string;
  filter: StatusFilter;
  search: string;
  /** What the list holds, for the label: "actividades", "preguntas". */
  label: string;
}

export function ListSearch({ path, filter, search, label }: ListSearchProps) {
  // A GET form drops the query of its action, so the params of the path travel as hidden fields.
  const [action = path, fixed = ""] = path.split("?");
  const inputId = `search-${action.split("/").pop()}`;

  return (
    <form role="search" method="get" action={action} className="ml-auto flex min-w-0 flex-[1_1_16rem] flex-wrap items-center gap-x-3 md:max-w-140">
      {[...new URLSearchParams(fixed)].map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {filter === "todos" ? null : <input type="hidden" name="estado" value={filter} />}
      <label htmlFor={inputId} className="sr-only">
        Buscar en {label}
      </label>
      <div className="ad-search">
        <button type="submit">
          <Icon name="search" />
          <span className="sr-only">Buscar</span>
        </button>
        <input id={inputId} type="search" name="q" defaultValue={search} maxLength={SEARCH_MAX_LENGTH} placeholder="Buscar" autoComplete="off" />
      </div>
      {search === "" ? null : (
        <Link href={listHref(path, { filter })} className="ad-link">
          Quitar búsqueda
        </Link>
      )}
    </form>
  );
}
