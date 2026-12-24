import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { getAuditLogPage } from "@/interface/admin/audit/audit-admin-read";
import { actorLabel, auditQuery, entityTypeLabel } from "@/interface/admin/audit/audit-labels";
import { formatClock, groupByDay, shortId } from "@/interface/admin/day-groups";
import { pluralize } from "@/interface/admin/publication-summary";

import { AreaTabs } from "../_components/area-tabs";
import { PageHeader } from "../_components/page-header";
import { EmptyState } from "../_components/empty-state";
import { SectionTitle } from "../_components/section-title";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ pagina?: string | string[]; tipo?: string | string[]; actor?: string | string[] }>;

/** What the entry is about, in words; its internal code is only the tooltip, or the text when the type has no words. */
function ActionLabel({ entityType, action }: { entityType: string; action: string }) {
  const label = entityTypeLabel(entityType);

  return <span title={action}>{label === entityType ? action : label}</span>;
}

export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  const { items, total, page, pageCount, entityTypes, filters, users } = await getAuditLogPage(await searchParams);
  const names = new Map(users.map((user) => [user.id, user.name]));
  const activeFilters = [filters.entityType, filters.actor].filter(Boolean).length;
  const filtered = activeFilters > 0;
  const days = groupByDay(items, (entry) => entry.at, new Date());

  return (
    <div>
      <AreaTabs area="ajustes" current="/admin/registro" role="ADMIN" />
      <PageHeader
        title="Registro de cambios"
        status={`${pluralize(total, "entrada", "entradas")}${filtered ? " con este filtro" : ""} · lo más reciente primero`}
        description="Quién cambió qué y cuándo. Solo guarda nombres e identificadores: nunca el contenido de los textos ni contraseñas."
      />

      {/* The log fills; the filter, the decision of the screen, lives in a 22rem panel that stays in sight (above the log on a phone). */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          {items.length === 0 ? (
            <EmptyState icon="list">{filtered ? "Ninguna entrada coincide con el filtro." : "Todavía no hay entradas en el registro."}</EmptyState>
          ) : (
            <div className="grid gap-10" aria-label="Entradas del registro" role="group">
              {days.map((day) => (
                <section key={day.key} aria-labelledby={`day-${day.key}`} className="grid gap-4">
                  {/* The day as an 18px heading with its total on the same line, so the days stand apart while scrolling. */}
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <SectionTitle id={`day-${day.key}`} className="first-letter:uppercase">
                      {day.label}
                    </SectionTitle>
                    <span className="font-mono text-[0.8125rem] text-mist">{pluralize(day.items.length, "entrada", "entradas")}</span>
                  </div>
                  <ol className="divide-y divide-border overflow-hidden rounded-card bg-card">
                    {day.items.map((entry) => (
                      <li key={entry.id} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-4 px-4 py-2.5">
                        <time dateTime={entry.at.toISOString()} className="pt-px font-mono text-[0.8125rem] whitespace-nowrap text-mist tabular-nums">
                          {formatClock(entry.at)}
                        </time>
                        <div className="grid min-w-0 gap-0.5">
                          <p className="wrap-anywhere">
                            <span className="font-bold">{actorLabel(entry, names)}</span> · {entry.summary}
                          </p>
                          <p className="font-mono text-xs text-mist">
                            <ActionLabel entityType={entry.entityType} action={entry.action} />
                            {/* A preview code row keeps its lifetime ("24h") as the entity id, which is not a record to point at. */}
                            {entry.entityId && entry.entityType !== "preview" ? (
                              <span title={entry.entityId}>
                                {" · "}#{shortId(entry.entityId)}
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}

          {pageCount > 1 ? (
            <nav aria-label="Páginas del registro" className="flex flex-wrap items-center gap-4">
              {page > 1 ? (
                <Button asChild variant="line" size="sm">
                  <Link href={auditQuery(filters, page - 1)} rel="prev">
                    Más recientes
                  </Link>
                </Button>
              ) : null}
              <span className="font-mono text-[0.8125rem] text-mist">
                Página {page} de {pageCount}
              </span>
              {page < pageCount ? (
                <Button asChild variant="line" size="sm">
                  <Link href={auditQuery(filters, page + 1)} rel="next">
                    Más antiguas
                  </Link>
                </Button>
              ) : null}
            </nav>
          ) : null}
        </div>

        <aside aria-labelledby="filter-title" className="grid gap-4 rounded-card bg-card px-4 py-2 max-lg:order-first md:px-5 lg:sticky lg:top-22 lg:py-5">
          <SectionTitle id="filter-title" className="max-lg:hidden">Filtrar</SectionTitle>
          {/* On a phone the filter folds, so the log comes first. From lg up its content always shows and the summary goes away; a
              browser that cannot unfold it with CSS (`::details-content`) keeps the summary to open it. */}
          <details open={filtered} className="group lg:details-content:[content-visibility:visible]">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky lg:supports-[selector(::details-content)]:hidden [&::-webkit-details-marker]:hidden">
              <span className="font-bold">Filtros</span>
              <span className="text-sm text-mist">{activeFilters === 0 ? "Ninguno activo" : pluralize(activeFilters, "activo", "activos")}</span>
              <Icon name="chev" className="ml-auto size-4 transition-transform duration-150 group-open:rotate-180" />
            </summary>
            <form method="get" action="/admin/registro" className="grid gap-4 max-lg:pt-3 max-lg:pb-2" aria-label="Filtrar el registro">
              <div className="grid gap-1.5">
                <Label htmlFor="audit-type">Tipo</Label>
                <Select id="audit-type" name="tipo" defaultValue={filters.entityType ?? ""}>
                  <option value="">Todos</option>
                  {entityTypes.map((type) => (
                    <option key={type} value={type}>
                      {entityTypeLabel(type)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="audit-actor">Quién</Label>
                <Select id="audit-actor" name="actor" defaultValue={filters.actor ?? ""}>
                  <option value="">Todos</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                  <option value="break_glass">Acceso de emergencia</option>
                  <option value="system">Sistema</option>
                </Select>
              </div>
              <div className="grid gap-2 border-t border-border pt-4">
                <Button type="submit" variant="line" className="min-h-11 w-full">
                  Filtrar
                </Button>
                {filtered ? (
                  <Button asChild variant="quiet">
                    <Link href="/admin/registro">Quitar filtros</Link>
                  </Button>
                ) : null}
              </div>
            </form>
          </details>
        </aside>
      </div>
    </div>
  );
}
