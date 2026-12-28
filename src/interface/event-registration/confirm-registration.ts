/*
 * The browser half of the confirm page: it POSTs the token of the email link to the public confirm endpoint and turns
 * the answer into one outcome the page can show. The server still decides everything. No server-only imports: the
 * button is a client component.
 */

import { errorCode, postToRegistrationEndpoint, retryAfterSeconds, waitText } from "./registration-endpoint-answer";

export type ConfirmOutcome =
  | { kind: "confirmed" | "already_confirmed" | "full" | "closed" | "expired" | "invalid" | "not_found" | "unavailable" | "failed" }
  | { kind: "rate_limited"; retryAfterSeconds: number | null };

/** Reads the confirm endpoint's answer (docs/REFERENCIA.md, "Event registration") without trusting its shape. */
export function confirmOutcomeFromResponse(status: number, body: unknown, retryAfter: string | null): ConfirmOutcome {
  if (status === 200) {
    const result = body !== null && typeof body === "object" && "status" in body ? body.status : undefined;

    return result === "confirmed" || result === "already_confirmed" ? { kind: result } : { kind: "failed" };
  }

  if (status === 429) return { kind: "rate_limited", retryAfterSeconds: retryAfterSeconds(retryAfter) };

  const code = errorCode(body);

  if (code === "full" || code === "closed" || code === "expired" || code === "invalid" || code === "not_found" || code === "unavailable") return { kind: code };

  return { kind: "failed" };
}

export interface ConfirmMessage {
  title: string;
  detail: string;
  /** The seat is the person's: show it, with the calendar. */
  reserved: boolean;
  /** The link is no use any more: offer the way back to the form. */
  backToForm: boolean;
  /** Worth pressing the button again. */
  retry: boolean;
}

const NONE = { reserved: false, backToForm: false, retry: false } as const;

/** What the page says for each outcome, addressed as tú like the rest of the registration page. */
export function confirmOutcomeMessage(outcome: ConfirmOutcome): ConfirmMessage {
  switch (outcome.kind) {
    case "confirmed":
      return { ...NONE, title: "Ya tienes tu entrada", detail: "Llega y di tu nombre. Unos días antes te enviaremos un recordatorio a este correo.", reserved: true };
    case "already_confirmed":
      return { ...NONE, title: "Ya tenías tu entrada", detail: "No necesitas hacer nada más: llega y di tu nombre. Unos días antes te enviaremos un recordatorio a este correo.", reserved: true };
    case "full":
      return { ...NONE, title: "Entradas agotadas", detail: "Los cupos se agotaron mientras confirmabas y no pudimos guardarte uno." };
    case "closed":
      return { ...NONE, title: "Las inscripciones cerraron", detail: "Cerraron antes de que confirmaras, así que no se guardó tu entrada." };
    case "expired":
      return { ...NONE, title: "Este enlace venció", detail: "Valía 48 horas. Inscríbete otra vez: toma un minuto.", backToForm: true };
    case "invalid":
      return { ...NONE, title: "Este enlace no sirve", detail: "Está incompleto o ya pediste uno más nuevo. Si te falta confirmar, inscríbete otra vez: toma un minuto.", backToForm: true };
    case "not_found":
      return { ...NONE, title: "Esta actividad ya no recibe inscripciones", detail: "No está disponible en este momento." };
    case "rate_limited":
      return { ...NONE, title: "Demasiados intentos", detail: `Espera ${waitText(outcome.retryAfterSeconds)} antes de intentarlo de nuevo.`, retry: true };
    case "unavailable":
      return { ...NONE, title: "No pudimos confirmar tu entrada", detail: "El servicio no está disponible en este momento. Inténtalo de nuevo en unos minutos.", retry: true };
    case "failed":
      return { ...NONE, title: "No pudimos confirmar tu entrada", detail: "Revisa tu conexión e inténtalo de nuevo.", retry: true };
  }
}

/** Posts the token to the confirm endpoint of the event (same origin: no CORS) and never throws: a dead network is an outcome too. */
export function submitConfirmation(slug: string, token: string, send: typeof fetch = fetch): Promise<ConfirmOutcome> {
  return postToRegistrationEndpoint(slug, "/confirm", { token }, confirmOutcomeFromResponse, { kind: "failed" }, send);
}
