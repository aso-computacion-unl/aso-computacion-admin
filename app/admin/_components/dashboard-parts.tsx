import Link from "next/link";
import type { ReactNode } from "react";

import type { RegistrationOverviewRow } from "@/application";
import { formatEventDate } from "@/interface/admin/events/event-timeline";
import type { DeployStatusDescription } from "@/interface/admin/deploy-status-label";
import type { PendingDraft } from "@/interface/admin/home-agenda";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { closing, MODE_LABELS, NOT_PUBLIC_LABELS, seatsSpoken, STATE_LABELS } from "../registrations/_components/registration-format";
import { SectionTitle } from "./section-title";

/** One tier of the home: a quiet eyebrow over its cards, so priority reads from top to bottom. */
export function Tier({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <SectionTitle id={id} variant="label" className="tracking-[0.12em]">
        {title}
      </SectionTitle>
      {children}
    </section>
  );
}

/** The 12-column frame of a tier from 1024px; one column below it. Each card keeps its own height, never its neighbour's. */
export const TIER_GRID = "grid items-start gap-4 lg:grid-cols-12 lg:gap-6";

const CARD = "grid min-w-0 content-start gap-3 rounded-card bg-card p-5 ring-1 ring-paper-ring ring-inset";

function Card({ id, title, aside, className, children }: { id: string; title: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn(CARD, className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <SectionTitle id={id}>{title}</SectionTitle>
        {aside ? <span className="text-sm text-mist">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** An empty card is one line: what it will hold and its next step, instead of a box with one grey sentence. */
function EmptyLine({ id, title, actions, className, children }: { id: string; title: string; actions: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-card bg-card px-5 py-4 ring-1 ring-paper-ring ring-inset", className)}>
      <div className="grid min-w-0 flex-[1_1_22rem] gap-0.5">
        <SectionTitle id={id}>{title}</SectionTitle>
        <p className="max-w-[68ch] text-sm text-mist">{children}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4.5 gap-y-2">{actions}</div>
    </section>
  );
}

const LINK = "text-sm font-semibold text-sky underline underline-offset-4 hover:text-sky-bright focus-visible:outline-2 focus-visible:outline-sky";
const TITLE_LINK = "font-bold wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-sky";
const ROW = "border-b border-paper-ring px-1 py-2.5 last:border-b-0";
const META = "font-mono text-[0.8125rem] text-mist";
const LINE_LINK = "inline-flex min-h-11 items-center gap-2";
const KBD = "grid h-5.5 min-w-5.5 place-items-center rounded-[6px] bg-foreground/10 px-1.5 font-mono text-xs font-semibold text-foreground pointer-coarse:hidden";
const CHIP = "inline-flex items-center rounded-xs px-2 text-xs leading-5 font-semibold whitespace-nowrap";

const STATE_CHIPS: Record<RegistrationOverviewRow["state"], string> = {
  open: "bg-success-tint text-success",
  full: "bg-tint-red text-on-tint-red",
  closed: "text-mist shadow-[inset_0_0_0_1px_var(--color-border)]",
};

const ROWS_SHOWN = 5;

/** «Inscripciones próximas»: seats, state and closing of each upcoming event that takes registrations. */
export function UpcomingRegistrations({ rows, className }: { rows: readonly RegistrationOverviewRow[] | null; className?: string }) {
  const registered = (rows ?? []).reduce((sum, row) => sum + row.registered, 0);
  const aside =
    rows && rows.length > 0 ? (
      <>
        <b className="text-foreground">{registered}</b> {registered === 1 ? "inscrito" : "inscritos"} en {rows.length} {rows.length === 1 ? "evento" : "eventos"} ·{" "}
        <Link href="/admin/registrations" className={LINK}>
          Ver inscripciones
        </Link>
      </>
    ) : (
      <Link href="/admin/registrations" className={LINK}>
        Ver inscripciones
      </Link>
    );

  if (rows?.length === 0) {
    return (
      <EmptyLine
        id="home-registrations"
        title="Inscripciones próximas"
        actions={
          <Button asChild variant="line" size="sm">
            <Link href="/admin/registrations/new">Crear inscripción</Link>
          </Button>
        }
        className={className}
      >
        No hay eventos próximos con inscripción. Cuando un evento pida cupo, aquí verá inscritos, cupos y cierre.
      </EmptyLine>
    );
  }

  return (
    <Card id="home-registrations" title="Inscripciones próximas" aside={aside} className={className}>
      {rows === null ? (
        <p className="py-3 text-mist">No pudimos leer las inscripciones. Intente de nuevo en un momento.</p>
      ) : (
        <ul>
          {rows.slice(0, ROWS_SHOWN).map((row) => {
            const fill = row.capacity ? Math.min(100, Math.round((row.registered / row.capacity) * 100)) : null;

            return (
              <li
                key={row.id}
                className={cn(ROW, "grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-0.5 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]")}
              >
                <span className={cn(META, "tabular-nums")}>{formatEventDate(row.date, row.datePrecision)}</span>
                <span className="grid min-w-0 gap-0.5 max-sm:col-start-1">
                  <Link href={`/admin/registrations?evento=${row.id}`} className={TITLE_LINK}>
                    {row.title}
                  </Link>
                  <span className="text-[0.8125rem] text-mist">
                    {`${MODE_LABELS[row.mode]}${row.publication === "live" ? "" : ` · ${NOT_PUBLIC_LABELS[row.publication].toLowerCase()}`} · cierra ${closing(row)}`}
                  </span>
                </span>
                <span className="grid gap-1.5 max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1 sm:w-54">
                  <span className="flex items-center gap-2.5 text-sm whitespace-nowrap">
                    <b aria-hidden="true" className="tabular-nums">
                      {row.capacity === null ? `${row.registered} ${row.registered === 1 ? "inscrito" : "inscritos"}` : `${row.registered} / ${row.capacity}`}
                    </b>
                    <span className="sr-only">{seatsSpoken(row)}</span>
                    <span className={cn(CHIP, "ml-auto", STATE_CHIPS[row.state])}>{STATE_LABELS[row.state]}</span>
                  </span>
                  {fill !== null ? (
                    <span aria-hidden="true" className="relative h-1.5 overflow-hidden rounded-full bg-foreground/14">
                      <i className={cn("absolute inset-y-0 left-0 rounded-full", row.state === "full" ? "bg-signal" : "bg-sky")} style={{ width: `${fill}%` }} />
                    </span>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** «Borradores»: what is half done, the last edited first; a scheduled one says so instead of offering to continue. */
export function Drafts({ drafts, total, scheduled, className }: { drafts: readonly PendingDraft[] | null; total: number; scheduled: number; className?: string }) {
  if (drafts?.length === 0) {
    return (
      <EmptyLine
        id="home-drafts"
        title="Borradores"
        actions={
          <>
            <Link href="/admin/events/new" className={cn(LINK, LINE_LINK)}>
              Nuevo evento <kbd className={KBD}>E</kbd>
            </Link>
            <Link href="/admin/news/new" className={cn(LINK, LINE_LINK)}>
              Nueva novedad <kbd className={KBD}>N</kbd>
            </Link>
          </>
        }
        className={className}
      >
        No hay borradores. Lo que guarde sin publicar queda aquí para continuarlo.
      </EmptyLine>
    );
  }

  return (
    <Card
      id="home-drafts"
      title="Borradores"
      aside={drafts && total > 0 ? <><b className="text-foreground">{total}</b>{scheduled > 0 ? ` · ${scheduled} ${scheduled === 1 ? "programado" : "programados"}` : null}</> : undefined}
      className={className}
    >
      {drafts === null ? (
        <p className="py-3 text-mist">No pudimos leer los borradores. Intente de nuevo en un momento.</p>
      ) : (
        <ul>
          {drafts.map((draft) => (
            <li key={`${draft.kind}-${draft.id}`} className={cn(ROW, "flex min-h-14 items-center justify-between gap-4")}>
              <span className="grid min-w-0 gap-0.5">
                <span className={META}>{draft.kind}</span>
                <Link href={draft.href} className={TITLE_LINK}>
                  {draft.title}
                </Link>
              </span>
              {draft.scheduled ? (
                <span className={cn(CHIP, "bg-tint-blue text-on-tint-blue")}>Programado</span>
              ) : (
                <Link href={draft.href} aria-label={`Continuar: ${draft.title}`} className={cn(LINK, "shrink-0")}>
                  Continuar
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export interface ActivityEntry {
  id: string;
  when: string;
  what: string;
  who: string;
  emergency: boolean;
  summary: string;
}

const ACTIVITY_PAGE_SIZE = 3;
const ACTIVITY_PATH = "/admin";
const activityHref = (page: number) => (page === 1 ? ACTIVITY_PATH : `${ACTIVITY_PATH}?actividad=${page}`);
// 20px of text; on a touch screen the hit area reaches 12px above and below it without moving the line.
const HISTORY_LINK = cn(LINK, "relative text-[0.8125rem] pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-3");
const PAGE_STEP = cn(
  "inline-grid size-10 place-items-center rounded-full text-mist shadow-[inset_0_0_0_1px_var(--color-border)] transition-colors duration-150 ease-out",
  "hover:bg-foreground/8 hover:text-foreground focus-visible:outline-2 focus-visible:outline-sky aria-disabled:pointer-events-none aria-disabled:opacity-40",
);

function Chevron({ back = false }: { back?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={cn("size-4", back && "-scale-x-100")} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

/** One step of the activity pager: a link, or a dimmed stand-in at either end. */
function PageStep({ target, label, back = false }: { target: number | null; label: string; back?: boolean }) {
  return target === null ? (
    <span role="link" aria-disabled="true" aria-label={label} className={PAGE_STEP}>
      <Chevron back={back} />
    </span>
  ) : (
    <Link href={activityHref(target)} scroll={false} aria-label={label} className={PAGE_STEP}>
      <Chevron back={back} />
    </Link>
  );
}

/**
 * «Actividad reciente» (administrators): secondary, so a quiet column beside the drafts rather than a card. It shows
 * three changes of the newest read at a time; the page (`?actividad=`) lives in the URL so Back returns to it.
 */
export function RecentActivity({ entries, page, className }: { entries: readonly ActivityEntry[] | null; page: number; className?: string }) {
  const pageCount = Math.max(1, Math.ceil((entries?.length ?? 0) / ACTIVITY_PAGE_SIZE));
  // A page past the end (a stale link) shows the last one; anything that is not a page number, the first.
  const current = Number.isInteger(page) && page >= 1 ? Math.min(page, pageCount) : 1;
  const first = (current - 1) * ACTIVITY_PAGE_SIZE;
  const shown = entries?.slice(first, first + ACTIVITY_PAGE_SIZE) ?? [];

  return (
    <section aria-labelledby="home-activity" className={cn("grid min-w-0 content-start gap-3 border-border max-lg:border-t max-lg:pt-4 lg:border-l lg:py-0.5 lg:pl-6", className)}>
      {entries?.length === 0 ? (
        <>
          <SectionTitle id="home-activity" variant="label">
            Actividad reciente
          </SectionTitle>
          <p className="max-w-[68ch] text-sm text-mist">
            Sin cambios todavía. Lo que se guarde aparece aquí con quién lo hizo ·{" "}
            <Link href="/admin/registro" className={HISTORY_LINK}>
              Historial completo
            </Link>
          </p>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <SectionTitle id="home-activity" variant="label">
              Actividad reciente
            </SectionTitle>
            <Link href="/admin/registro" className={HISTORY_LINK}>
              Historial completo
            </Link>
          </div>
          {entries === null ? (
            <p className="text-sm text-mist">No pudimos leer el historial. Intente de nuevo en un momento.</p>
          ) : (
            <ol className="grid gap-3">
              {shown.map((entry) => (
                <li key={entry.id} className="grid min-w-0 gap-0.5">
                  <span className="font-mono text-xs text-mist">
                    {entry.when} · {entry.what}
                  </span>
                  <span className="line-clamp-2 text-sm wrap-anywhere">
                    <b className={entry.emergency ? "text-on-tint-red" : undefined}>{entry.who}</b> · {entry.summary}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {entries && pageCount > 1 ? (
            <nav aria-label="Páginas de la actividad" className="flex items-center gap-1.5">
              <PageStep target={current > 1 ? current - 1 : null} label="Cambios más recientes" back />
              <span className="min-w-[11ch] text-center font-mono text-xs text-mist tabular-nums">
                {`${first + 1}–${first + shown.length} de ${entries.length}`}
              </span>
              <PageStep target={current < pageCount ? current + 1 : null} label="Cambios anteriores" />
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}

export interface PublishedCounts {
  events: number | null;
  news: number | null;
  faqs: number | null;
}

export interface AccountCare {
  sessions: number | null;
  suspended: number | null;
  trash: number | null;
}

function Value({ href, value, label }: { href: string; value: number | null; label: string }) {
  if (value === null) return null;

  return (
    <Link href={href} className="hover:underline focus-visible:outline-2 focus-visible:outline-sky pointer-coarse:min-h-11 pointer-coarse:content-center">
      <b className="mr-1 text-xl font-extrabold leading-tight">{value}</b>
      {label}
    </Link>
  );
}

const STRIP_CELL = "grid content-start gap-1.5 px-5 py-4 max-lg:border-t max-lg:first:border-t-0 lg:border-l lg:first:border-l-0 border-paper-ring";
const STRIP_TITLE = "text-[0.8125rem] font-[650] text-mist";
const VALUES = "m-0 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]";

/** «Estado»: one small strip with the public site, what is published and (administrators) the care of the accounts. */
export function StatusStrip({ deploy, published, account }: { deploy: DeployStatusDescription | undefined; published: PublishedCounts; account: AccountCare | null }) {
  return (
    <div className={cn("grid rounded-card bg-card ring-1 ring-paper-ring ring-inset", account ? "lg:grid-cols-[1fr_1.2fr_1.4fr]" : "lg:grid-cols-[1fr_1.2fr]")}>
      <section aria-labelledby="status-site" className={STRIP_CELL}>
        <h3 id="status-site" className={STRIP_TITLE}>
          Sitio público
        </h3>
        {deploy === undefined ? (
          <p className="m-0 text-mist">No pudimos leer el último despliegue.</p>
        ) : (
          <div role="status" className="grid gap-0.5">
            {deploy.tone === "ok" ? (
              <span className="flex items-center gap-2 font-bold">
                <span aria-hidden="true" className="size-2 rounded-full bg-success" />
                Al día
              </span>
            ) : null}
            <span className={cn("font-mono text-[0.8125rem] wrap-anywhere", deploy.tone === "failed" ? "text-error" : "text-mist")}>{deploy.text}</span>
            {deploy.tone === "failed" && deploy.hint ? <span className="max-w-[68ch] text-[0.8125rem] text-mist">{deploy.hint}</span> : null}
          </div>
        )}
      </section>
      <section aria-labelledby="status-published" className={STRIP_CELL}>
        <h3 id="status-published" className={STRIP_TITLE}>
          Publicado en el sitio
        </h3>
        <p className={VALUES}>
          <Value href="/admin/events" value={published.events} label={published.events === 1 ? "evento" : "eventos"} />
          <Value href="/admin/news" value={published.news} label={published.news === 1 ? "novedad" : "novedades"} />
          <Value href="/admin/faqs" value={published.faqs} label={published.faqs === 1 ? "pregunta" : "preguntas"} />
        </p>
      </section>
      {account ? (
        <section aria-labelledby="status-account" className={STRIP_CELL}>
          <h3 id="status-account" className={STRIP_TITLE}>
            Cuidado de la cuenta
          </h3>
          <p className={VALUES}>
            <Value href="/admin/sesiones" value={account.sessions} label={account.sessions === 1 ? "sesión activa" : "sesiones activas"} />
            <Value href="/admin/foro/miembros?estado=suspendidos" value={account.suspended} label={account.suspended === 1 ? "cuenta suspendida" : "cuentas suspendidas"} />
            <Value href="/admin/papelera" value={account.trash} label="en la papelera" />
          </p>
        </section>
      ) : null}
    </div>
  );
}
