"use client";

import { useId, useRef, useState } from "react";

import type { ForumReportItemResult } from "@/application";
import type { ForumDecisionKind } from "@/application/forum/forum-moderation.use-cases";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  decideForumReports,
  setForumMemberSuspended,
  setForumReplyHidden,
  setForumThreadHidden,
  setForumThreadLocked,
  undoForumDecision,
  undoForumMemberSuspension,
  undoForumThreadLock,
} from "@/interface/admin/forum/moderation-actions";
import { initialsOf } from "@/interface/forum/forum-display";
import { cn } from "@/lib/utils";

import { PostTime } from "../../../../foro/_components/post-time";
import { Field, FieldError } from "../../../_components/form-parts";
import { useModeration } from "../../_components/use-moderation";
import { ReportMenu } from "./report-menu";

type Target = ForumReportItemResult["target"];

/** What was written: its start, and the whole of it once it is opened. */
function Said({ target, done }: { target: Target; done: boolean }) {
  const box = cn("rounded-[1.25rem] px-5 py-3.5 text-[1.0625rem] wrap-anywhere whitespace-pre-wrap", done ? "bg-pale" : "bg-warning-soft");

  if (target.excerpt === target.body) return <blockquote className={box}>{target.body}</blockquote>;

  return (
    <details className={cn("group", box)}>
      <summary className="cursor-pointer list-none rounded-xs [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">{target.excerpt} </span>
        <span className="inline-flex min-h-11 items-center font-semibold text-link">
          <span className="group-open:hidden">Ver todo</span>
          <span className="hidden group-open:inline">Ver menos</span>
        </span>
      </summary>
      <blockquote>{target.body}</blockquote>
    </details>
  );
}

const decidedLabel = ({ decision, target }: ForumReportItemResult) => (decision?.status === "DISMISSED" ? "Se quedó" : target.hidden ? "Oculta" : "Resuelto");

/**
 * A reported post and the one decision its reports ask for: what was said at the left; why, and what to do, at the right
 * (under it on a phone). A decided one says how it ended and who decided, and lets it be shown or reopened.
 */
export function ReportCard({ item, now }: { item: ForumReportItemResult; now: Date }) {
  const { reports, decision, target } = item;
  const { pending, error, step } = useModeration();
  const [asking, setAsking] = useState<"note" | "suspend" | null>(null);
  const [note, setNote] = useState("");
  const titleId = useId();
  const root = useRef<HTMLElement>(null);
  const post = { kind: target.kind, id: target.id };
  const what = target.kind === "thread" ? "pregunta" : "respuesta";
  const about = ` la ${what} de ${target.authorName}`;
  const plural = reports.length > 1;

  const decide = (kind: ForumDecisionKind) =>
    step(
      () => decideForumReports(post, reports.map((report) => report.id), kind, note),
      ({ decision: taken }) => {
        const solved = plural ? "Reportes resueltos" : "Reporte resuelto";
        const text = {
          keep: target.hidden ? "Sigue oculta" : "Se queda en el foro",
          hide: taken?.hidden ? `${what === "pregunta" ? "Pregunta" : "Respuesta"} oculta` : `${solved}. Ya estaba oculta`,
          solve: solved,
        }[kind];

        return { text, undo: taken && { run: () => undoForumDecision(post, taken), done: "Decisión deshecha" } };
      },
    );
  const lock = (locked: boolean) =>
    step(
      () => setForumThreadLocked(target.threadId, locked),
      ({ at }) => ({ text: locked ? "Conversación cerrada" : "Conversación reabierta", undo: at && { run: () => undoForumThreadLock(target.threadId, at), done: "Conversación reabierta" } }),
    );
  const suspend = (suspended: boolean) =>
    step(
      () => setForumMemberSuspended(target.authorId, suspended),
      ({ at }) => {
        setAsking(null);

        return {
          text: suspended ? `${target.authorName} ya no entra al foro` : `${target.authorName} puede entrar otra vez`,
          undo: at && { run: () => undoForumMemberSuspension(target.authorId, at), done: "Cuenta reactivada. Tendrá que iniciar sesión otra vez" },
        };
      },
    );
  // Back to where it was asked from, before the question goes away with the focus in it.
  const cancelSuspend = () => {
    root.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
    setAsking(null);
  };
  const show = () => step(() => (target.kind === "thread" ? setForumThreadHidden(target.id, false) : setForumReplyHidden(target.id, false)), () => ({ text: "Se ve otra vez en el foro" }));

  return (
    <article ref={root} data-slot="report-card" aria-labelledby={titleId} className="ad-sheet ad-report">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="ad-avatar mr-0">
          {initialsOf(target.authorName)}
        </span>
        <p className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem] text-muted-foreground">
          <b className="font-semibold wrap-anywhere text-foreground">{target.authorName}</b>
          <span>{target.categoryName}</span>
          <PostTime date={target.postedAt} now={now} />
          {target.locked ? <span className="ad-chip">Cerrada</span> : null}
          {target.authorSuspended ? (
            <span className="ad-chip" data-tone="warn">
              Suspendido
            </span>
          ) : null}
          {target.hidden && decision?.status !== "RESOLVED" ? (
            <span className="ad-chip" data-tone="warn">
              Oculta
            </span>
          ) : null}
        </p>
        {decision ? null : (
          <ReportMenu
            label={`Más opciones para${about}`}
            items={[
              { icon: "lock", label: target.locked ? "Reabrir conversación" : "Cerrar conversación", to: () => lock(!target.locked) },
              target.authorSuspended
                ? { icon: "user", label: `Reactivar a ${target.authorName}`, to: () => suspend(false) }
                : { icon: "user", label: `Suspender a ${target.authorName}`, to: () => setAsking("suspend"), opens: true },
              { icon: "check", label: "Resolver sin ocultar", to: () => decide("solve") },
              { icon: "edit", label: "Nota para el equipo", to: () => setAsking("note"), opens: true },
              ...(target.kind === "thread" && target.hidden
                ? []
                : [
                    {
                      icon: "eye" as const,
                      label: (
                        <>
                          Ver en el foro<small className="block text-sm font-normal text-muted-foreground">Con tu cuenta de estudiante</small>
                        </>
                      ),
                      to: `/foro/hilo/${target.threadId}`,
                    },
                  ]),
            ]}
          />
        )}
      </div>

      <h2 id={titleId} className={cn("wrap-anywhere", target.kind === "thread" ? "text-[1.3125rem] leading-tight font-semibold tracking-[-0.02em]" : "text-[1.0625rem] text-muted-foreground")}>
        {target.kind === "reply" ? <span className="sr-only">Respuesta en: </span> : null}
        {target.threadTitle}
      </h2>

      <Said target={target} done={decision !== null} />

      <div className="ad-verdict">
        <ul className="grid gap-2">
          {plural ? <li className="font-semibold">{reports.length} reportes</li> : null}
          {reports.map((report) => (
            <li key={report.id} className="flex gap-2.5">
              <Icon name="flag" className="mt-1 size-4.5 shrink-0 text-muted-foreground" />
              <p className="min-w-0 wrap-anywhere">
                {report.reason}{" "}
                <small className="text-[0.9375rem] text-muted-foreground">
                  {report.reporterName}, <PostTime date={report.createdAt} now={now} />
                </small>
              </p>
            </li>
          ))}
          {decision?.note ? (
            <li className="flex gap-2.5">
              <Icon name="edit" className="mt-1 size-4.5 shrink-0 text-muted-foreground" />
              <p className="min-w-0 wrap-anywhere">
                <b className="font-semibold">Nota</b> {decision.note}
              </p>
            </li>
          ) : null}
        </ul>

        {asking === "note" ? (
          <Field label="Nota para el equipo" hint="Se guarda al decidir.">
            {(control) => <Textarea {...control} rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} autoFocus />}
          </Field>
        ) : null}

        {asking === "suspend" ? (
          <div role="group" aria-label={`Confirmar: suspender a ${target.authorName}`} className="grid gap-3">
            <p>
              <b className="font-semibold">¿Suspender a {target.authorName}?</b> No podrá leer ni escribir en el foro, y se cierran sus sesiones.
            </p>
            <div className="ad-decide">
              <Button variant="danger" size="sm" busy={pending} aria-disabled={pending || undefined} onClick={() => suspend(true)}>
                Suspender
              </Button>
              <Button variant="line" size="sm" aria-disabled={pending || undefined} onClick={cancelSuspend} autoFocus>
                Cancelar
              </Button>
            </div>
          </div>
        ) : decision ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="ad-chip bg-wash">{decidedLabel(item)}</span>
            <span className="text-[0.9375rem] wrap-anywhere text-muted-foreground">
              {decision.by}, <PostTime date={decision.at} now={now} />
            </span>
            {target.hidden ? (
              <Button variant="quiet" size="sm" className="-ml-3 px-3 text-link" aria-disabled={pending || undefined} onClick={show}>
                <Icon name="eye" />
                <span>
                  Mostrar<span className="sr-only">{about}</span>
                </span>
              </Button>
            ) : null}
            {target.locked ? (
              <Button variant="quiet" size="sm" className="-ml-3 px-3 text-link" aria-disabled={pending || undefined} onClick={() => lock(false)}>
                <span>
                  Reabrir<span className="sr-only"> la conversación</span>
                </span>
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="ad-decide">
            <Button data-decide="" size="sm" className="min-h-12" aria-disabled={pending || undefined} onClick={() => decide("keep")}>
              <span>
                Dejar<span className="sr-only">{about}</span>
              </span>
            </Button>
            <Button variant="danger" size="sm" className="min-h-12" aria-disabled={pending || undefined} onClick={() => decide("hide")}>
              <span>
                Ocultar<span className="sr-only">{about}</span>
              </span>
            </Button>
          </div>
        )}
        {error ? <FieldError>{error}</FieldError> : null}
      </div>
    </article>
  );
}
