import Link from "next/link";

import { Icon, type IconName } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getAuditLogPage } from "@/interface/admin/audit/audit-admin-read";
import { actorLabel } from "@/interface/admin/audit/audit-labels";
import { getLastDeployStatus } from "@/interface/admin/deploy-status-admin-read";
import { describeDeployStatus, formatElapsed } from "@/interface/admin/deploy-status-label";
import { getAdminRegistrationOverview } from "@/interface/admin/event-registrations/registrations-overview-admin-read";
import { groupEvents, todayInLoja } from "@/interface/admin/events/event-timeline";
import { getAdminEvents } from "@/interface/admin/events/events-admin-read";
import { getAdminForumReports } from "@/interface/admin/forum/forum-moderation-read";
import { buildHomeAgenda } from "@/interface/admin/home-agenda";
import { buildAttention } from "@/interface/admin/home-attention";
import { getAdminNewsItems } from "@/interface/admin/news/news-admin-read";
import { RESTRICTED_NOTICE } from "@/interface/admin/role-labels";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { initialsOf } from "@/interface/forum/forum-display";
import { cn } from "@/lib/utils";

import { DateTile, Seats, whenAndWhere } from "./_components/event-row-parts";
import { PageHeader } from "./_components/page-header";
import { SectionTitle } from "./_components/section-title";

// Read on every request.
export const dynamic = "force-dynamic";

const UPCOMING_SHOWN = 4;
const CHANGES_SHOWN = 5;

const JOBS: readonly { href: string; icon: IconName; label: string }[] = [
  { href: "/admin/events/new", icon: "plus", label: "Crear una actividad" },
  { href: "/admin/registrations", icon: "users", label: "Ver quién se inscribió" },
  { href: "/admin/news/new", icon: "news", label: "Publicar una novedad" },
  { href: "/admin/foro/reportes", icon: "msg", label: "Revisar el foro" },
];

/** A read that fails yields `undefined` instead of taking the whole home down. */
async function attempt<T>(read: () => Promise<T>): Promise<T | undefined> {
  try {
    return await read();
  } catch {
    return undefined;
  }
}

export default async function AdminHomePage({ searchParams }: { searchParams: Promise<{ acceso?: string | string[] }> }) {
  // Before the reads below, which swallow their own failures: a lost session must redirect, not show an empty home.
  const actor = await requirePageSession();
  const isAdmin = actor.role === "ADMIN";
  const restricted = (await searchParams).acceso === "restringido";
  const now = new Date();

  const [events, news, reports, overview, deployStatus, audit] = await Promise.all([
    attempt(getAdminEvents),
    attempt(getAdminNewsItems),
    attempt(() => getAdminForumReports({ status: "open", page: 1 })),
    attempt(getAdminRegistrationOverview),
    getLastDeployStatus(),
    // The change log is the administrator's: an editor's home never asks for it.
    isAdmin ? attempt(() => getAuditLogPage({ pagina: "1" })) : undefined,
  ]);

  const agenda = buildHomeAgenda({ events: events ?? [], news: news ?? [], openReports: reports?.total ?? null, now });
  const pending = buildAttention({ openReports: agenda.openReports, upcoming: overview?.upcoming ?? [], drafts: agenda.drafts, now });
  const unread = [events, news, reports, overview].includes(undefined);
  const moreDrafts = agenda.draftsTotal - agenda.drafts.length;
  const upcoming = events && groupEvents(events, todayInLoja(now)).upcoming.slice(0, UPCOMING_SHOWN);
  const seats = new Map((overview?.upcoming ?? []).map((row) => [row.id, row]));
  const names = new Map((audit?.users ?? []).map((user) => [user.id, user.name]));
  const deploy = deployStatus === undefined ? undefined : describeDeployStatus(deployStatus, now);

  return (
    <div className="ad-page">
      <PageHeader title="¿Qué quieres hacer?" />

      {restricted ? (
        <p role="status" className="flex items-center gap-2.5 rounded-[1.25rem] bg-warning-soft px-4.5 py-3.5 text-warning">
          <Icon name="lock" />
          {RESTRICTED_NOTICE}
        </p>
      ) : null}

      <ul className="ad-jobs">
        {JOBS.map((job) => (
          <li key={job.href}>
            <Link href={job.href}>
              <Icon name={job.icon} className="size-7" />
              <b>{job.label}</b>
            </Link>
          </li>
        ))}
      </ul>

      <div className="ad-beside">
        <div className="ad-stack">
          <section aria-labelledby="home-pending" className="ad-sheet grid gap-3">
            <SectionTitle id="home-pending">Pendiente</SectionTitle>
            {unread ? <p className="text-danger">No pudimos leer todo. Recarga la página en un momento.</p> : null}
            {pending.length > 0 ? (
              <ul className="ad-rows">
                {pending.map((item) => (
                  <li key={item.id} className="ad-row min-h-0">
                    <div className="ad-name">
                      <h3>{item.title}</h3>
                      {item.detail ? <p>{item.detail}</p> : null}
                    </div>
                    <Button asChild size="sm" variant="line">
                      <Link href={item.href}>
                        {item.action}
                        <span className="sr-only">: {item.title}</span>
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : unread ? null : (
              <p className="text-muted-foreground">Todo al día.</p>
            )}
            {moreDrafts > 0 ? <p className="text-muted-foreground">{moreDrafts === 1 ? "Y 1 más sin publicar." : `Y ${moreDrafts} más sin publicar.`}</p> : null}
          </section>

          <section aria-labelledby="home-upcoming" className="ad-sheet grid gap-3">
            <div className="ad-title">
              <SectionTitle id="home-upcoming">Lo que viene</SectionTitle>
              <Link href="/admin/events" className="ad-link">
                Ver todas
              </Link>
            </div>
            {upcoming && upcoming.length > 0 ? (
              <ul className="ad-rows">
                {upcoming.map((event) => {
                  const row = seats.get(event.id);

                  return (
                    <li key={event.id} className="ad-row">
                      <DateTile date={event.date} precision={event.datePrecision} />
                      <div className="ad-name">
                        <h3>{event.title}</h3>
                        <p>{whenAndWhere(event)}</p>
                      </div>
                      {row ? <Seats row={row} className="w-44" /> : null}
                      <Button asChild size="sm" variant="line">
                        <Link href={row ? `/admin/registrations?evento=${event.id}` : `/admin/events/${event.id}/edit`}>
                          {row ? "Ver inscritos" : "Editar"}
                          <span className="sr-only">: {event.title}</span>
                        </Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : upcoming ? (
              <p className="text-muted-foreground">No hay actividades por venir.</p>
            ) : (
              <p className="text-danger">No pudimos leer las actividades.</p>
            )}
          </section>
        </div>

        <aside className="ad-stack">
          {isAdmin ? (
            <section aria-labelledby="home-changes" className="ad-sheet grid gap-3">
              <div className="ad-title">
                <SectionTitle id="home-changes">Últimos cambios</SectionTitle>
                <Link href="/admin/registro" className="ad-link">
                  Ver todos
                </Link>
              </div>
              {audit === undefined ? (
                <p className="text-danger">No pudimos leer el historial.</p>
              ) : audit.items.length === 0 ? (
                <p className="text-muted-foreground">Todavía no hay cambios.</p>
              ) : (
                <ol className="grid gap-4">
                  {audit.items.slice(0, CHANGES_SHOWN).map((entry) => {
                    const who = actorLabel(entry, names);
                    const emergency = entry.actorKind === "break_glass";

                    return (
                      <li key={entry.id} className="flex gap-2 leading-snug">
                        <span aria-hidden="true" className={cn("ad-avatar", emergency && "bg-danger-soft! text-danger!")}>
                          {emergency ? <Icon name="alert" className="size-4" /> : initialsOf(who)}
                        </span>
                        <span className="min-w-0 wrap-anywhere">
                          {entry.summary}
                          <small className={cn("block text-[0.9375rem]", emergency ? "text-danger" : "text-muted-foreground")}>
                            {who}, {formatElapsed(entry.at, now)}
                          </small>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          ) : null}

          <section aria-labelledby="home-site" className="ad-sheet grid gap-2">
            <SectionTitle id="home-site">La página</SectionTitle>
            {deploy ? (
              <div role="status" className="grid gap-1">
                <p className={deploy.tone === "failed" ? "font-semibold text-danger" : "text-muted-foreground"}>{deploy.text}</p>
                {deploy.tone === "failed" && deploy.hint ? <p className="text-[0.9375rem] text-muted-foreground">{deploy.hint}</p> : null}
              </div>
            ) : (
              <p className="text-danger">No pudimos leer la última actualización.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
