import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { getAuditLogPage } from "@/interface/admin/audit/audit-admin-read";
import { actorLabel, auditQuery, entityTypeLabel } from "@/interface/admin/audit/audit-labels";
import { formatClock, groupByDay } from "@/interface/admin/day-groups";
import { initialsOf } from "@/interface/forum/forum-display";
import { cn } from "@/lib/utils";

import { AreaHead } from "../_components/area-tabs";
import { EmptyState } from "../_components/empty-state";
import { SectionTitle } from "../_components/section-title";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ pagina?: string | string[]; tipo?: string | string[]; actor?: string | string[] }>;

export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  const { items, page, pageCount, entityTypes, filters, users } = await getAuditLogPage(await searchParams);
  const names = new Map(users.map((user) => [user.id, user.name]));
  const filtered = Boolean(filters.entityType || filters.actor);
  const days = groupByDay(items, (entry) => entry.at, new Date());

  return (
    <div className="ad-page">
      <AreaHead area="ajustes" current="/admin/registro" role="ADMIN" />

      <section className="ad-sheet grid gap-5">
        <form method="get" action="/admin/registro" className="flex flex-wrap items-end gap-3" aria-label="Filtrar el historial">
          <div className="grid min-w-0 flex-[1_1_12rem] gap-1.5 md:max-w-64">
            <Label htmlFor="audit-type">Qué</Label>
            <Select id="audit-type" name="tipo" defaultValue={filters.entityType ?? ""}>
              <option value="">Todo</option>
              {entityTypes.map((type) => (
                <option key={type} value={type}>
                  {entityTypeLabel(type)}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid min-w-0 flex-[1_1_12rem] gap-1.5 md:max-w-64">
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
          <Button type="submit" variant="line" size="sm" className="min-h-13">
            Filtrar
          </Button>
          {filtered ? (
            <Link href="/admin/registro" className="ad-link min-h-13">
              Quitar filtros
            </Link>
          ) : null}
        </form>

        {items.length === 0 ? (
          <EmptyState icon="history">{filtered ? "Nada con ese filtro." : "Todavía no hay cambios."}</EmptyState>
        ) : (
          <div className="grid gap-7" aria-label="Historial de cambios" role="group">
            {days.map((day) => (
              <section key={day.key} aria-labelledby={`day-${day.key}`} className="grid gap-2">
                <SectionTitle id={`day-${day.key}`} className="first-letter:uppercase">
                  {day.label}
                </SectionTitle>
                <ol className="ad-rows">
                  {day.items.map((entry) => {
                    const who = actorLabel(entry, names);
                    const emergency = entry.actorKind === "break_glass";

                    return (
                      <li key={entry.id} className="ad-row min-h-0 flex-nowrap! gap-x-2!">
                        <span aria-hidden="true" className={cn("ad-avatar", emergency && "bg-danger-soft! text-danger!")}>
                          {emergency ? <Icon name="alert" className="size-4" /> : initialsOf(who)}
                        </span>
                        <div className="ad-name flex-1!">
                          <p className="text-base! text-foreground!">{entry.summary}</p>
                          <p>
                            {who}, <time dateTime={entry.at.toISOString()}>{formatClock(entry.at)}</time>.{" "}
                            {/* The internal code of the change stays in the tooltip, for whoever has to trace it. */}
                            <span title={entry.entityId ? `${entry.action} ${entry.entityId}` : entry.action}>{entityTypeLabel(entry.entityType)}</span>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        )}

        {pageCount > 1 ? (
          <nav aria-label="Páginas del historial" className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-[0.9375rem] text-muted-foreground">
            <div className="justify-self-start">
              {page > 1 ? (
                <Button asChild variant="line" size="sm">
                  <Link href={auditQuery(filters, page - 1)} rel="prev">
                    Más recientes
                  </Link>
                </Button>
              ) : null}
            </div>
            <span className="text-center">
              Página {page} de {pageCount}
            </span>
            <div className="justify-self-end">
              {page < pageCount ? (
                <Button asChild variant="line" size="sm">
                  <Link href={auditQuery(filters, page + 1)} rel="next">
                    Más antiguas
                  </Link>
                </Button>
              ) : null}
            </div>
          </nav>
        ) : null}
      </section>
    </div>
  );
}
