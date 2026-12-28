import type { RegistrationOverviewRow } from "@/application";

import type { PendingDraft } from "./home-agenda";

const HOUR_MS = 60 * 60 * 1000;
/** A registration that closes within three days is worth a look today. */
const CLOSING_SOON_MS = 72 * HOUR_MS;
/** From 80 % of its seats an activity is about to fill. */
const ALMOST_FULL = 0.8;

const CLOSES = new Intl.DateTimeFormat("es-EC", { weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Guayaquil" });

export interface AttentionItem {
  id: string;
  title: string;
  /** Why it is here, in one sentence. */
  detail?: string;
  href: string;
  /** The one button of the row: it says what it does. */
  action: string;
}

interface AttentionInput {
  /** Open forum reports, or null when the queue could not be read. */
  openReports: number | null;
  upcoming: readonly RegistrationOverviewRow[];
  drafts: readonly PendingDraft[];
  now: Date;
}

function registrationItem(row: RegistrationOverviewRow, now: Date): AttentionItem | null {
  // Only what the public page shows is taking people right now.
  if (row.publication !== "live" || row.state === "closed") return null;

  const base = { id: `registration-${row.id}`, title: row.title };

  if (row.state === "full") return { ...base, detail: `Entradas agotadas: ${row.registered} de ${row.capacity}.`, href: `/admin/registrations/${row.id}/edit`, action: "Cambiar los cupos" };

  const reasons: string[] = [];

  if (row.capacity !== null && row.registered / row.capacity >= ALMOST_FULL) {
    const left = row.capacity - row.registered;

    reasons.push(`${left === 1 ? "Queda 1 cupo" : `Quedan ${left} cupos`} de ${row.capacity}.`);
  }

  const untilClose = row.deadline === null ? null : row.deadline.getTime() - now.getTime();

  if (row.deadline && untilClose !== null && untilClose > 0 && untilClose <= CLOSING_SOON_MS) {
    reasons.push(`Cierra el ${CLOSES.format(row.deadline).replace(",", " a las")}.`);
  }

  return reasons.length === 0 ? null : { ...base, detail: reasons.join(" "), href: `/admin/registrations?evento=${row.id}`, action: "Ver inscritos" };
}

/**
 * «Pendiente» on the home: what somebody can act on now, the most urgent first. People waiting on a report, then the
 * activities full, about to fill or about to close, then what is not published yet.
 */
export function buildAttention({ openReports, upcoming, drafts, now }: AttentionInput): AttentionItem[] {
  const reports: AttentionItem[] =
    openReports === null || openReports === 0
      ? []
      : [{ id: "reports", title: openReports === 1 ? "1 reporte en el foro" : `${openReports} reportes en el foro`, href: "/admin/foro/reportes", action: "Revisar" }];

  return [
    ...reports,
    ...upcoming.flatMap((row) => registrationItem(row, now) ?? []),
    ...drafts.map((draft) => ({ id: `draft-${draft.kind}-${draft.id}`, title: draft.title, detail: "Sin publicar.", href: draft.href, action: "Revisar y publicar" })),
  ];
}
