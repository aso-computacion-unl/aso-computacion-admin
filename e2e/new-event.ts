import { expect, type Page } from "@playwright/test";

import { openMoreOptions, openSchedule } from "./more-options";

const MODE_LABELS = { unl: "Solo estudiantes UNL", open: "Cualquier persona" } as const;

export interface NewEvent {
  title: string;
  description?: string;
  /** `YYYY-MM-DD`. */
  date?: string;
  /** `YYYY-MM`, for a month-only date. */
  month?: string;
  hora?: string;
  lugar?: string;
  registration?: { mode: keyof typeof MODE_LABELS; capacity?: number; deadline?: string };
  highlights?: string;
  /** `YYYY-MM-DDTHH:mm` */
  publishAt?: string;
  unpublishAt?: string;
  /** Fields under «Más opciones», by label. */
  more?: Record<string, string>;
}

const question = (page: Page, text: string) => page.getByRole("heading", { name: text, exact: true });

async function next(page: Page, heading: string) {
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(question(page, heading)).toBeVisible();
}

/** Answers the four questions of a new event and stops at «Revisa y publica», with nothing saved yet. */
export async function answerNewEvent(page: Page, event: NewEvent, path: "/admin/events/new" | null = "/admin/events/new") {
  // Hydrated first: a radio clicked before that is reset when React takes the form over.
  if (path) await page.goto(path, { waitUntil: "networkidle" });

  await page.getByLabel("Título", { exact: true }).fill(event.title);
  if (event.description !== undefined) await page.getByLabel("Descripción", { exact: true }).fill(event.description);
  await next(page, "¿Cuándo y dónde?");

  if (event.month !== undefined) {
    await page.getByRole("radio", { name: "Solo el mes" }).check();
    await page.getByLabel("Mes", { exact: true }).fill(event.month);
  }
  if (event.date !== undefined) await page.getByLabel("Fecha", { exact: true }).fill(event.date);
  if (event.hora !== undefined) await page.getByLabel("Hora", { exact: true }).fill(event.hora);
  if (event.lugar !== undefined) await page.getByLabel("Lugar", { exact: true }).fill(event.lugar);
  await next(page, "¿Hay que inscribirse?");

  if (event.registration) {
    const { mode, capacity, deadline } = event.registration;
    const kind = page.getByRole("radio", { name: "Sí, con entrada" });

    // From Inscritos the kind is already chosen.
    if (await kind.count()) await kind.check();
    await page.getByRole("radio", { name: MODE_LABELS[mode] }).check();
    if (capacity !== undefined) await page.getByLabel("Cupos").fill(String(capacity));
    if (deadline !== undefined) await page.getByLabel("Hasta cuándo se inscriben").fill(deadline);
  }
  await next(page, "Revisa y publica");

  if (event.highlights !== undefined) await page.getByLabel("Puntos destacados").fill(event.highlights);
  if (event.publishAt !== undefined || event.unpublishAt !== undefined) await openSchedule(page);
  if (event.publishAt !== undefined) await page.getByLabel("Publicar el").fill(event.publishAt);
  if (event.unpublishAt !== undefined) await page.getByLabel("Retirar el").fill(event.unpublishAt);
  if (event.more) await openMoreOptions(page);
  for (const [label, value] of Object.entries(event.more ?? {})) await page.getByLabel(label, { exact: true }).fill(value);
}

/** Creates an event through its four steps and waits for its edit page, where the photos are added. */
export async function createEvent(page: Page, event: NewEvent, { publish }: { publish: boolean }) {
  await answerNewEvent(page, event);
  await page.getByRole("button", { name: publish ? "Publicar ahora" : "Guardar sin publicar" }).click();
  await expect(page).toHaveURL(/\/admin\/events\/[^/]+\/edit#fotos$/, { timeout: 30_000 });
}
