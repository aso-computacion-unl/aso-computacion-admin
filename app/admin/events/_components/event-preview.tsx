import type { EventFormValues } from "@/interface/admin/events/event-form-values";
import { formatEventDate } from "@/interface/admin/events/event-timeline";

import { CardPreview } from "../../_components/editor-split";
import { Changed, SiteSection } from "../../_components/publish-preview";
import type { PublishField } from "../../_components/publish-diff";
import { MODE_LABELS } from "../../registrations/_components/registration-format";

const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

/** What the owner can change on an event, in the words of the list of changes. */
export const EVENT_PUBLISH_FIELDS: readonly PublishField<EventFormValues>[] = [
  { name: "title", label: "Título" },
  { name: "date", label: "Fecha", format: (values) => formatEventDate(values.date || null, values.datePrecision) },
  { name: "type", label: "Tipo", format: (values) => values.type || "Sin tipo" },
  { name: "description", label: "Descripción" },
  { name: "commitMessage", label: "Mensaje de commit" },
  { name: "hora", label: "Hora" },
  { name: "lugar", label: "Lugar" },
  { name: "para", label: "Para quién es" },
  { name: "linkUrl", label: "Enlace" },
  { name: "linkLabel", label: "Texto del enlace" },
  { name: "highlights", label: "Puntos destacados" },
  { name: "featured", label: "Destacado" },
  { name: "publishAt", label: "Publicar el" },
  { name: "unpublishAt", label: "Retirar el" },
  { name: "slug", label: "Dirección" },
];

/**
 * When the preview says sign-ups end: the cierre when there is one; without it, a dated event closes when its day ends
 * (Ecuador time), and only a month-only or undated event never closes by date.
 */
function closingLine(closes: string | null, { date, datePrecision }: EventFormValues): string {
  if (closes) return `Hasta el ${closes}`;

  return date && datePrecision === "day" ? `Hasta el ${formatEventDate(date)}` : "Sin fecha de cierre";
}

/** A registration as the preview shows it, read-only: it is set in Inscritos, the cierre already worded. */
export interface PreviewRegistration {
  mode: keyof typeof MODE_LABELS;
  capacity: number | null;
  closes: string | null;
}

/** The registration in words: «Sí, 40 cupos. Solo estudiantes UNL. Hasta el 12 dic 2026, 23:59.» */
export function registrationText({ mode, capacity, closes }: PreviewRegistration): string {
  const seats = capacity === null ? "sin límite de cupos" : `${capacity} ${capacity === 1 ? "cupo" : "cupos"}`;

  return [`Sí, ${seats}.`, `${MODE_LABELS[mode]}.`, ...(closes ? [`Hasta el ${closes}.`] : [])].join(" ");
}

/** The event as its page shows it: when and where, what it is about, and how to sign up when people can. */
export function EventPreview({
  values,
  changed,
  previous,
  registration,
}: {
  values: EventFormValues;
  changed: ReadonlySet<string>;
  previous: EventFormValues | null;
  registration?: PreviewRegistration | null;
}) {
  const before = new Set(lines(previous?.highlights ?? ""));
  const link = values.linkLabel || values.linkUrl;
  const facts = [
    ["Hora", values.hora, "hora"],
    ["Lugar", values.lugar, "lugar"],
    ["Para quién es", values.para, "para"],
  ].filter(([, value]) => value);

  return (
    <>
      <SiteSection>Actividades</SiteSection>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid min-w-0 content-start gap-4">
          <p className="font-semibold text-link">
            <Changed on={changed.has("date")}>{formatEventDate(values.date || null, values.datePrecision)}</Changed>
          </p>
          <h3 className="text-[clamp(1.75rem,2.6vw,2.5rem)] leading-[1.1] font-semibold tracking-[-0.02em] wrap-anywhere">
            <Changed on={changed.has("title")}>{values.title}</Changed>
          </h3>
          {values.type ? (
            <p>
              <span className="ad-chip">
                <Changed on={changed.has("type")}>{TYPE_LABELS[values.type] ?? values.type}</Changed>
              </span>
            </p>
          ) : null}
          {values.commitMessage ? (
            <p className="text-muted-foreground wrap-anywhere">
              <Changed on={changed.has("commitMessage")}>{values.commitMessage}</Changed>
            </p>
          ) : null}
          {values.description ? (
            <p className="max-w-prose wrap-anywhere">
              <Changed on={changed.has("description")}>{values.description}</Changed>
            </p>
          ) : null}
          {values.highlights.trim() ? (
            <ul className="grid list-disc gap-1 pl-5 marker:text-link">
              {lines(values.highlights).map((line) => (
                <li key={line}>
                  <Changed on={changed.has("highlights") && !before.has(line)}>{line}</Changed>
                </li>
              ))}
            </ul>
          ) : null}
          {link ? (
            <p className="font-semibold text-link underline underline-offset-4 wrap-anywhere">
              <Changed on={changed.has("linkUrl") || changed.has("linkLabel")}>{link}</Changed>
            </p>
          ) : null}
        </div>
        <div className="grid content-start gap-4">
          {facts.length > 0 ? (
            <dl className="grid gap-3">
              {facts.map(([label, value, name]) => (
                <div key={name}>
                  <dt className="text-[0.9375rem] text-muted-foreground">{label}</dt>
                  <dd className="font-semibold wrap-anywhere">
                    <Changed on={changed.has(name!)}>{value}</Changed>
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          {registration ? (
            <div data-slot="registration-ticket" className="grid gap-1 rounded-[1.25rem] bg-wash p-5">
              <b className="text-[1.3125rem] font-semibold">{registration.capacity === null ? "Sin límite de cupos" : `${registration.capacity} ${registration.capacity === 1 ? "cupo" : "cupos"}`}</b>
              <span>{MODE_LABELS[registration.mode]}</span>
              <span>{closingLine(registration.closes, values)}</span>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

const TYPE_LABELS: Record<string, string> = { taller: "Taller", charla: "Charla", evento: "Evento", comunidad: "Comunidad" };

/** «12 dic 2026, 23:59» from a datetime-local value, read as written (Ecuador time), never through the browser's zone. */
export function formatDeadline(deadline: string): string {
  const day = formatEventDate(deadline.slice(0, 10));

  return deadline.length >= 16 ? `${day}, ${deadline.slice(11, 16)}` : day;
}

/** The event as the list of activities shows it, small enough to sit beside the form: it follows the values as they are typed. */
export function EventCardPreview({ values, registration }: { values: EventFormValues; registration?: PreviewRegistration }) {
  const facts = [values.date ? formatEventDate(values.date, values.datePrecision) : "Sin fecha", values.hora.trim(), values.lugar.trim()].filter(Boolean).join(", ");

  return (
    <CardPreview label="Así se verá en la página" section={TYPE_LABELS[values.type] ?? "Actividad"}>
      <b className="text-[1.1875rem] leading-tight font-semibold wrap-anywhere">{values.title || "Sin título"}</b>
      <p className="wrap-anywhere text-muted-foreground">{facts}</p>
      {registration ? <p className="wrap-anywhere">Inscripción: {registrationText(registration).replace("Sí, ", "")}</p> : null}
    </CardPreview>
  );
}
