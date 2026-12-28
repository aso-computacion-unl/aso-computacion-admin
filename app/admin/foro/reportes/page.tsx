import { FORUM_REPORTS_PAGE_SIZE } from "@/application";
import { getAdminForumReports } from "@/interface/admin/forum/forum-moderation-read";
import { parseReportQueueParams, reportQueueHref } from "@/interface/admin/forum/report-queue-params";
import { requirePageSession } from "@/interface/auth/require-page-session";

import { AreaHead } from "../../_components/area-tabs";
import { EmptyState } from "../../_components/empty-state";
import { Pager } from "../../_components/pager";
import { ReportCard } from "./_components/report-controls";
import { ReportQueue } from "./_components/report-queue";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ estado?: string | string[]; pagina?: string | string[] }>;

export default async function AdminForumReportsPage({ searchParams }: { searchParams: SearchParams }) {
  const { role } = await requirePageSession();
  const { status, page } = parseReportQueueParams(await searchParams);
  const [reports, waiting] = await Promise.all([getAdminForumReports({ status, page }), status === "open" ? null : getAdminForumReports({ status: "open", page: 1 })]);
  const path = reportQueueHref(status, 1);
  const now = new Date();

  return (
    <div className="ad-page">
      <AreaHead area="foro" current={path} role={role} waiting={(waiting ?? reports).total} />
      <ReportQueue key={status}>
        {reports.items.length === 0 ? (
          <section className="ad-sheet">
            <EmptyState icon="check">{status === "open" ? "Todo al día." : "Nada revisado todavía."}</EmptyState>
          </section>
        ) : (
          <ul aria-label={status === "open" ? "Por revisar" : "Revisados"} className="grid gap-3">
            {reports.items.map((item) => (
              <li key={item.reports[0]?.id} className="min-w-0">
                <ReportCard item={item} now={now} />
              </li>
            ))}
          </ul>
        )}
      </ReportQueue>
      <Pager path={path} filter="todos" search="" page={{ ...reports, pageSize: FORUM_REPORTS_PAGE_SIZE }} />
    </div>
  );
}
