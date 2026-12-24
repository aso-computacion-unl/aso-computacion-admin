import Link from "next/link";
import type { ReactNode } from "react";

import { FORUM_REPORTS_PAGE_SIZE, type ForumReportItemResult } from "@/application";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getAdminForumReports } from "@/interface/admin/forum/forum-moderation-read";
import { parseReportPosition, parseReportQueueParams, reportPositionHref, reportQueueHref } from "@/interface/admin/forum/report-queue-params";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { cn } from "@/lib/utils";

import { PageHeader } from "../../_components/page-header";
import { SectionTitle } from "../../_components/section-title";
import { Panel } from "../../_components/form-layout";
import { EmptyState } from "../../_components/empty-state";
import { Stamp } from "../../_components/timeline-parts";
import { ReportActions } from "./_components/report-controls";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

const WHEN = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" });

type SearchParams = Promise<{ estado?: string | string[]; pagina?: string | string[]; n?: string | string[] }>;

const OUTCOME_LABELS = { RESOLVED: "Resuelto", DISMISSED: "Descartado", OPEN: "Abierto" } as const;

const LINK = "inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-sky underline-offset-4 hover:underline";

const QUOTE = "border-l-2 border-dashed border-sky pl-4 text-base whitespace-pre-wrap wrap-anywhere";
const META = "font-mono text-[0.8125rem] text-mist wrap-anywhere";

/** The closed summary row of a native disclosure on this page. */
function DisclosureSummary({ children }: { children: ReactNode }) {
  return (
    <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-control text-sm font-semibold text-sky focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky [&::-webkit-details-marker]:hidden">
      {children}
      <Icon name="chev" className="size-4 transition-transform duration-150 group-open:rotate-180" />
    </summary>
  );
}

/** What was reported and the state it is in now: the kind of post and whatever the moderation did to it or its author. */
function TargetStamps({ target }: { target: ForumReportItemResult["target"] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Stamp>{target.kind === "thread" ? "Hilo" : "Respuesta"}</Stamp>
      {target.hidden ? <Stamp>Oculto</Stamp> : null}
      {target.locked ? <Stamp>Hilo cerrado</Stamp> : null}
      {target.authorSuspended ? <Stamp>Autor suspendido</Stamp> : null}
    </div>
  );
}

function Byline({ report }: { report: ForumReportItemResult }) {
  return (
    <p className={META}>
      Publicado por {report.target.authorName} · reportado por {report.reporterName} el {WHEN.format(report.createdAt)}
    </p>
  );
}

function Reason({ children }: { children: string }) {
  return (
    <p className="text-sm wrap-anywhere">
      <span className="font-bold">Motivo: </span>
      {children}
    </p>
  );
}

/** The quoted text: short at first, and the whole of it (instead of the short one) once its disclosure is open. */
function ReportedText({ target }: { target: ForumReportItemResult["target"] }) {
  if (target.excerpt === target.body) return <blockquote className={QUOTE}>{target.body}</blockquote>;

  return (
    <div className="group/text grid gap-2">
      <blockquote className={cn(QUOTE, "group-has-[details[open]]/text:hidden")}>{target.excerpt}</blockquote>
      <details className="group">
        <DisclosureSummary>Ver el texto completo</DisclosureSummary>
        <blockquote className={cn(QUOTE, "mt-2")}>{target.body}</blockquote>
      </details>
    </div>
  );
}

/** The one report in view: where it is, the quoted text, who wrote and who reported it, and what it says now. The decision lives in the side panel. */
function ReportCard({ report }: { report: ForumReportItemResult }) {
  const { target } = report;

  return (
    <Panel aria-labelledby={`report-${report.id}`} className="grid gap-4">
      <TargetStamps target={target} />

      <div className="grid gap-1">
        <h2 id={`report-${report.id}`} className="text-lg font-bold font-stretch-[112%] wrap-anywhere">
          {target.threadTitle}
        </h2>
        <Byline report={report} />
      </div>

      <ReportedText target={target} />

      <Reason>{report.reason}</Reason>
    </Panel>
  );
}

/** A closed report as one compact row: what it was about, how it ended and when. What was reported is folded under it, to check the decision. */
function ClosedRow({ report }: { report: ForumReportItemResult }) {
  return (
    <li className="grid gap-1 rounded-card bg-card p-4">
      <p className="flex flex-wrap items-center gap-2">
        <Stamp>{OUTCOME_LABELS[report.status]}</Stamp>
        <span className="font-bold wrap-anywhere">{report.target.threadTitle}</span>
      </p>
      <p className={META}>
        Cerrado {report.resolvedAt ? `el ${WHEN.format(report.resolvedAt)}` : ""}
        {report.resolutionNote ? ` · Nota: ${report.resolutionNote}` : ""}
      </p>
      <details className="group">
        <DisclosureSummary>
          Ver lo reportado<span className="sr-only">: {report.target.threadTitle}</span>
        </DisclosureSummary>
        <div className="mt-2 grid gap-3">
          <TargetStamps target={report.target} />
          <Byline report={report} />
          <blockquote className={QUOTE}>{report.target.body}</blockquote>
          <Reason>{report.reason}</Reason>
        </div>
      </details>
    </li>
  );
}

export default async function AdminForumReportsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePageSession();
  const params = await searchParams;
  const { status, page: closedPage } = parseReportQueueParams(params);
  const requested = parseReportPosition(params);
  const showingOpen = status === "open";
  // Both queues are read for the counts in the tabs; the one in view is read at the page that holds the report asked for.
  const [open, closed] = await Promise.all([
    getAdminForumReports({ status: "open", page: showingOpen ? Math.ceil(requested / FORUM_REPORTS_PAGE_SIZE) : 1 }),
    getAdminForumReports({ status: "closed", page: showingOpen ? 1 : closedPage }),
  ]);
  // A position past the end (a report was closed meanwhile) lands on the last one.
  const position = Math.min(requested, open.total);
  const report = open.items[position - 1 - (open.page - 1) * FORUM_REPORTS_PAGE_SIZE];
  const counts = { open: open.total, closed: closed.total };

  return (
    <div>
      <PageHeader title="Reportes del foro" />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <nav aria-label="Filtrar reportes">
          <ul className="flex flex-wrap gap-2">
            {(["open", "closed"] as const).map((queue) => (
              <li key={queue}>
                <Link
                  href={reportQueueHref(queue, 1)}
                  aria-current={queue === status ? "true" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-full border border-input px-3.5 text-sm font-semibold text-mist",
                    "transition-colors duration-150 ease-out hover:bg-foreground/6 hover:text-foreground",
                    "aria-[current=true]:border-action aria-[current=true]:bg-action aria-[current=true]:text-on-action",
                  )}
                >
                  {queue === "open" ? "Abiertos" : "Cerrados"}
                  <span className="font-mono text-xs">{counts[queue]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/admin/foro/miembros" className={LINK}>
          Miembros
        </Link>
        {actor.role === "ADMIN" ? (
          <Link href="/admin/foro/categorias" className={LINK}>
            Categorías
          </Link>
        ) : null}
      </div>

      {showingOpen ? (
        report ? (
          // The report is read on the left and decided on the right, in a 22rem panel that stays in sight (below on a phone).
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <section className="grid min-w-0 gap-4" aria-label="Reporte abierto">
              <nav aria-label="Recorrer los reportes" className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-[0.8125rem] text-mist">
                  {position} de {open.total}
                </span>
                {position > 1 ? (
                  <Button asChild variant="line" size="sm">
                    <Link href={reportPositionHref(position - 1)} rel="prev">
                      <Icon name="left" />
                      Anterior
                    </Link>
                  </Button>
                ) : null}
                {position < open.total ? (
                  <Button asChild variant="line" size="sm">
                    <Link href={reportPositionHref(position + 1)} rel="next">
                      Siguiente
                      <Icon name="right" />
                    </Link>
                  </Button>
                ) : null}
              </nav>
              <ReportCard report={report} />
            </section>
            <aside aria-labelledby="decide-title" className="grid gap-4 rounded-card bg-card p-4 md:p-5 lg:sticky lg:top-22">
              <SectionTitle id="decide-title">Decidir</SectionTitle>
              <ReportActions key={report.id} report={report} />
            </aside>
          </div>
        ) : (
          <EmptyState icon="check">No hay reportes abiertos</EmptyState>
        )
      ) : closed.items.length === 0 ? (
        <EmptyState icon="alert">Todavía no se cerró ningún reporte.</EmptyState>
      ) : (
        <ul className="mt-6 grid gap-2" aria-label="Reportes cerrados">
          {closed.items.map((item) => (
            <ClosedRow key={item.id} report={item} />
          ))}
        </ul>
      )}

      {!showingOpen && closed.pageCount > 1 ? (
        <nav aria-label="Páginas de reportes" className="mt-6 flex items-center gap-4">
          {closed.page > 1 ? (
            <Button asChild variant="line" size="sm">
              <Link href={reportQueueHref("closed", closed.page - 1)} rel="prev">
                Anteriores
              </Link>
            </Button>
          ) : null}
          <span className="font-mono text-[0.8125rem] text-mist">
            Página {closed.page} de {closed.pageCount}
          </span>
          {closed.page < closed.pageCount ? (
            <Button asChild variant="line" size="sm">
              <Link href={reportQueueHref("closed", closed.page + 1)} rel="next">
                Siguientes
              </Link>
            </Button>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
