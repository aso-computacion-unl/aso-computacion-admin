import Link from "next/link";

import type { Page } from "@/application";
import { Button } from "@/components/ui/button";
import { listHref } from "@/interface/admin/list-params";
import { pluralize } from "@/interface/admin/publication-summary";
import type { StatusFilter } from "@/interface/admin/status-filter";

interface PagerProps {
  path: string;
  filter: StatusFilter;
  search: string;
  page: Pick<Page<unknown>, "page" | "pageCount" | "pageSize" | "total">;
}

/** Where the list stands and the two steps through its pages, as links that keep the filter and the search. A search also says how many it found. */
export function Pager({ path, filter, search, page }: PagerProps) {
  const { total, pageCount } = page;
  const href = (target: number) => listHref(path, { filter, search, page: target });
  const searching = search !== "" && total > 0;

  if (pageCount === 1 && !searching) return null;

  return (
    <nav aria-label="Paginación" className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-[0.9375rem] text-muted-foreground">
      <div className="justify-self-start">
        {page.page > 1 ? (
          <Button asChild variant="line" size="sm">
            <Link href={href(page.page - 1)} rel="prev">
              Anterior
            </Link>
          </Button>
        ) : null}
      </div>
      <p role="status" className="text-center tabular-nums">
        {searching ? pluralize(total, "resultado", "resultados") : null}
        {searching && pageCount > 1 ? ". " : null}
        {pageCount > 1 ? `Página ${page.page} de ${pageCount}` : null}
      </p>
      <div className="justify-self-end">
        {page.page < pageCount ? (
          <Button asChild variant="line" size="sm">
            <Link href={href(page.page + 1)} rel="next">
              Siguiente
            </Link>
          </Button>
        ) : null}
      </div>
    </nav>
  );
}
