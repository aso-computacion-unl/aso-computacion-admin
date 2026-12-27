import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { openMoreOptions } from "./more-options";
import { publish } from "./publish";
import { chooseRegistration } from "./registration";
import { E2E_ORIGIN } from "./support/app-origin";

const PASSWORD = process.env.ADMIN_PASSWORD ?? "";
// Signed cookie value of an editor session that scripts/run-e2e.mjs planted in the database.
const EDITOR_SESSION = process.env.E2E_EDITOR_SESSION ?? "";
const BASE_URL = E2E_ORIGIN;

// The open form's rate limit is five attempts per client every ten minutes and every request here comes from the
// same address: the whole file posts to it at most twice.
const FORM = { name: "Ana Pérez", email: "ana@example.com", institution: "Universidad Nacional de Loja", career: "Computación", semester: 5 };

async function logInAsAdmin(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

async function actAsEditor(context: BrowserContext) {
  await context.clearCookies();
  await context.addCookies([{ name: "admin_session", value: EDITOR_SESSION, url: BASE_URL }]);
}

/** Creates a published «Evento con inscripción» with the open form and two seats; returns its id and public slug. */
async function createRegistrableEvent(page: Page, title: string) {
  // Wait for the form to hydrate: a switch clicked before that is reset when React takes the form over.
  await page.goto("/admin/events/new", { waitUntil: "networkidle" });
  await page.getByLabel("Título").fill(title);
  await page.getByLabel("Fecha", { exact: true }).fill("2099-11-28");
  await chooseRegistration(page, { mode: "open", capacity: 2 });
  await openMoreOptions(page);
  await page.getByLabel("Hora").fill("09:00 - 11:00");
  await page.getByLabel("Lugar").fill("Laboratorio 2");
  // Click the visible switch: forcing a click on the hidden input can land on the sticky action bar.
  await page.locator("label").filter({ has: page.getByRole("switch", { name: /Publicado/ }) }).click();
  await expect(page.getByRole("switch", { name: /Publicado/ })).toBeChecked();
  await publish(page);
  await expect(page).toHaveURL(/\/admin\/events\/[^/]+\/edit(?:[?#].*)?$/);

  const id = /\/admin\/events\/([^/]+)\/edit(?:[?#].*)?$/.exec(page.url())![1]!;
  const slug = title.toLowerCase().replaceAll(" ", "-");

  return { id, slug };
}

test.beforeAll(() => {
  expect(PASSWORD, "run the suite with `npm run e2e`").not.toBe("");
  expect(EDITOR_SESSION, "run the suite with `npm run e2e`").not.toBe("");
});

test("an event with the open form: the settings stick, the public API and the calendar file show it, and the form refuses a request without the Turnstile check", async ({ page, request }) => {
  const title = `E2E inscripcion ${Date.now()}`;

  await logInAsAdmin(page);
  const { id, slug } = await createRegistrableEvent(page, title);

  // The settings were saved: the event's editor shows them read-only, with the ways to change them and to the registrations.
  await page.goto(`/admin/events/${id}/edit`);
  const registration = page.getByRole("region", { name: "Inscripción", exact: true });
  await expect(registration).toContainText("Inscripción: Formulario abierto · 2 cupos");
  await expect(registration.getByRole("link", { name: "Gestionar inscripción" })).toHaveAttribute("href", `/admin/registrations/${id}/edit`);
  await expect(registration.getByRole("link", { name: "Ver inscripciones" })).toHaveAttribute("href", `/admin/events/${id}/registrations`);
  await expect(page.getByLabel("Cupos")).toHaveCount(0);

  // The public API adds the registration; everything it already had is still there.
  const body = await (await request.get("/api/public/content")).json();
  const event = body.events.find((entry: { title: string }) => entry.title === title);

  expect(body.schemaVersion).toBe(1);
  expect(event).toMatchObject({ slug, title, date: "2099-11-28", hora: "09:00 - 11:00", lugar: "Laboratorio 2", registration: { mode: "open", capacity: 2, deadline: null } });
  expect(event.structuredData).toEqual({ startDate: "2099-11-28T09:00:00-05:00", endDate: "2099-11-28T11:00:00-05:00", location: "Laboratorio 2", registrationUrl: expect.stringMatching(new RegExp(`/inscripciones/${slug}$`)) });

  // The calendar file is public and holds the event only.
  const calendar = await request.get(`/api/public/events/${slug}/calendar.ics`);
  const ics = await calendar.text();

  expect(calendar.status()).toBe(200);
  expect(calendar.headers()["content-type"]).toBe("text/calendar; charset=utf-8");
  expect(ics).toContain(`SUMMARY:${title}`);
  expect(ics).toContain("DTSTART:20991128T140000Z");
  expect((await request.get("/api/public/events/no-existe/calendar.ics")).status()).toBe(404);

  // The e2e app has Cloudflare's test secret: a request that brings no Turnstile token is refused before anything is read,
  // and nothing is stored. (That the form also refuses when Turnstile cannot decide, 503, is the unit test of the check.)
  const refused = await request.post(`/api/public/events/${slug}/registrations`, { data: FORM });

  expect(refused.status()).toBe(400);
  expect(await refused.json()).toEqual({ error: "captcha" });
  expect((await request.post(`/api/public/events/${slug}/registrations`, { data: "{not json", headers: { "content-type": "application/json" } })).status()).toBe(400);

  await page.goto(`/admin/registrations?evento=${id}`);
  await expect(page.getByText("Todavía no hay inscripciones.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Exportar CSV" })).toBeVisible();

  // The old per-event address still works: it lands on the same screen with the event selected.
  await page.goto(`/admin/events/${id}/registrations`);
  await expect(page).toHaveURL(new RegExp(`/admin/registrations\\?evento=${id}$`));
});

test("the registrations belong to the admin and the editor, but only an admin can export them", async ({ page, context, request }) => {
  const title = `E2E inscritos ${Date.now()}`;

  await logInAsAdmin(page);
  const { id } = await createRegistrableEvent(page, title);

  // An admin downloads a CSV (BOM, header, no rows yet) and the download is audited without any person's data.
  const exported = await page.request.get(`/admin/events/${id}/registrations/export`);

  expect(exported.status()).toBe(200);
  expect(exported.headers()["content-type"]).toBe("text/csv; charset=utf-8");
  expect(exported.headers()["content-disposition"]).toContain("attachment");
  expect(await exported.text()).toContain('"Nombre","Correo","Forma de inscripción"');
  await page.goto("/admin/registro");
  await expect(page.getByText("Inscripciones exportadas (0)").first()).toBeVisible();

  // An editor sees the page, without the export or any delete control, and the export itself is refused.
  await actAsEditor(context);
  await page.goto(`/admin/registrations?evento=${id}`);
  await expect(page.getByRole("heading", { name: "Inscripciones", level: 1 })).toBeVisible();
  await expect(page.getByText("Solo un administrador puede exportar o eliminar.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Exportar CSV" })).toHaveCount(0);
  expect((await page.request.get(`/admin/events/${id}/registrations/export`)).status()).toBe(403);

  // Nobody signed in gets sent to the login, for the page and for the download.
  await context.clearCookies();
  expect((await request.get(`/admin/events/${id}/registrations`, { maxRedirects: 0 })).status()).toBe(307);
  expect((await request.get(`/admin/events/${id}/registrations/export`, { maxRedirects: 0 })).status()).toBe(307);
});

test("the seats endpoint counts a registrable event for anyone, and the admin overview lists it with a link to its registrants", async ({ page, request }) => {
  const title = `E2E cupos ${Date.now()}`;

  await logInAsAdmin(page);
  const { id, slug } = await createRegistrableEvent(page, title);

  // Public, PII-free, readable from any origin, short cache: the event shows with its two seats free.
  const seats = await request.get("/api/public/events/seats", { headers: { origin: "https://preview.example" } });
  const body = await seats.json();

  expect(seats.status()).toBe(200);
  expect(seats.headers()["access-control-allow-origin"]).toBe("*");
  expect(seats.headers()["cache-control"]).toBe("public, max-age=0, s-maxage=5, must-revalidate");
  expect(body.events).toContainEqual({ slug, capacity: 2, registered: 0, seatsLeft: 2, status: "open" });

  // The screen is one click from the rail and lists the event; its link selects that event and shows its people.
  // Events and people sit side by side on wide screens (80rem and up); narrower ones show one at a time.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Inscripciones", exact: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/registrations$/);
  await expect(page.getByRole("heading", { name: "Inscripciones", level: 1 })).toBeVisible();

  const row = page.getByRole("navigation", { name: "Eventos con inscripción" }).getByRole("link", { name: new RegExp(title) });

  await expect(row).toContainText("0 / 2");
  await expect(row).toContainText("Abierta");
  await row.click();
  await expect(page).toHaveURL(new RegExp(`/admin/registrations\\?evento=${id}$`));
  await expect(row).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("heading", { name: title, level: 2 })).toBeVisible();
  await expect(page.getByText("Formulario abierto").first()).toBeVisible();
  await expect(page.getByText("Todavía no hay inscripciones.")).toBeVisible();
});

test("the UNL-account registration page answers 404 for an unknown event", async ({ request }) => {
  expect((await request.get("/inscripciones/no-existe")).status()).toBe(404);
});
