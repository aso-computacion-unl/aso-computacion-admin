import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listMock, countsMock, overviewMock } = vi.hoisted(() => ({ listMock: vi.fn(), countsMock: vi.fn(), overviewMock: vi.fn() }));

vi.mock("@/interface/admin/events/events-admin-read", () => ({ getAdminEvents: listMock, getAdminEventCounts: countsMock }));
vi.mock("@/interface/auth/require-page-session", () => ({ requirePageSession: vi.fn(async () => ({ kind: "user", role: "ADMIN", name: "Ana Pérez" })) }));
vi.mock("@/interface/admin/event-registrations/registrations-overview-admin-read", () => ({ getAdminRegistrationOverview: overviewMock }));
vi.mock("@/interface/admin/events/actions", () => ({ trashEvent: vi.fn(), setEventPublished: vi.fn() }));
vi.mock("@/interface/admin/trash/actions", () => ({ restoreTrashed: vi.fn() }));
vi.mock("@/interface/admin/bulk/actions", () => ({ bulkSetPublished: vi.fn(), bulkTrash: vi.fn() }));

import AdminEventsPage from "../../../../app/admin/events/page";

const event = (index: number, overrides: { date?: string | null; isPublished?: boolean; title?: string; registrationMode?: string } = {}) => ({
  id: `event-${index}`,
  title: overrides.title ?? `Evento ${index}`,
  date: overrides.date === undefined ? "2020-03-01" : overrides.date,
  datePrecision: "day",
  type: "taller",
  commitMessage: null,
  description: null,
  isPublished: overrides.isPublished ?? true,
  updatedAt: new Date("2020-03-02T12:00:00Z"),
  photoCount: 0,
  registrationMode: overrides.registrationMode ?? "none",
  publishFrom: null,
  publishUntil: null,
});

const render = async (searchParams: Record<string, string> = {}) =>
  renderToStaticMarkup(await AdminEventsPage({ searchParams: Promise.resolve(searchParams) }));

const pastEvents = Array.from({ length: 12 }, (_, index) => event(index));
const draft = event(100, { title: "Borrador nuevo", isPublished: false });
const upcoming = event(101, { title: "Taller futuro", date: "2999-01-01" });

beforeEach(() => {
  listMock.mockReset();
  countsMock.mockReset();
  overviewMock.mockReset().mockResolvedValue({ upcoming: [], past: [] });
  // More than a handful of rows, so the search and the bulk tools are on.
  listMock.mockResolvedValue([...pastEvents, draft, upcoming]);
  countsMock.mockResolvedValue({ published: 13, draft: 1 });
});

describe("the events list", () => {
  it("has no selection bar before anything is selected", async () => {
    const html = await render({ vista: "pasados" });

    expect(html).not.toContain("Nada seleccionado");
    expect(html).not.toContain("Acciones en lote");
    expect(html).toContain('aria-label="Seleccionar: Evento 0"');
  });

  it("puts the view tabs, the status tabs and the search on one row", async () => {
    const html = await render();
    const views = html.indexOf('<nav aria-label="Fechas"');
    const tabs = html.indexOf('<nav aria-label="Filtrar por estado"');
    const search = html.indexOf('<form role="search"');
    const between = html.slice(views, search);

    expect(views).toBeGreaterThan(-1);
    expect(tabs).toBeGreaterThan(views);
    expect(search).toBeGreaterThan(tabs);
    // One flex wrapper opens right before the view tabs and holds all three: nothing closes between them.
    expect(html.slice(html.lastIndexOf("<div", views), views)).toBe('<div class="ad-bar">');
    expect(between.match(/<\/div>/g) ?? []).toHaveLength(0);
  });
});

describe("the Lo que viene / Ya pasaron tabs", () => {
  it("opens on Lo que viene: drafts first, then the upcoming ones, and nothing past", async () => {
    const html = await render();

    expect(html).toContain("Borrador nuevo");
    expect(html).toContain("Taller futuro");
    expect(html.indexOf("Borrador nuevo")).toBeLessThan(html.indexOf("Taller futuro"));
    expect(html).not.toContain("Evento 0");
  });

  it("shows only the past events under ?vista=pasados", async () => {
    const html = await render({ vista: "pasados" });

    expect(html).toContain("Evento 0");
    expect(html).not.toContain("Borrador nuevo");
    expect(html).not.toContain("Taller futuro");
  });

  it("marks the current tab, says how many each holds, and keeps the search and filter but not the page", async () => {
    const html = await render({ vista: "pasados", q: "Evento", estado: "publicados", pagina: "1" });
    const nav = html.slice(html.indexOf('<nav aria-label="Fechas"'), html.indexOf("</nav>", html.indexOf('<nav aria-label="Fechas"')));

    expect(nav).toMatch(/<a[^>]*href="\/admin\/events\?estado=publicados&amp;q=Evento"[^>]*>Lo que viene <small[^>]*>2<\/small><\/a>/);
    expect(nav).toMatch(/<a aria-current="true"[^>]*href="\/admin\/events\?vista=pasados&amp;estado=publicados&amp;q=Evento"[^>]*>Ya pasaron <small[^>]*>12<\/small><\/a>/);
    expect(nav.match(/aria-current/g) ?? []).toHaveLength(1);
  });

  it("keeps the tab in the status filter, the search form and the pager", async () => {
    listMock.mockResolvedValue(Array.from({ length: 25 }, (_, index) => event(index)));
    const html = await render({ vista: "pasados" });

    expect(html).toContain('href="/admin/events?vista=pasados&amp;estado=borradores"');
    expect(html).toContain('type="hidden" name="vista" value="pasados"');
    expect(html).toContain('href="/admin/events?vista=pasados&amp;pagina=2"');
    expect(html).toContain("Página 1 de 3");
  });

  it("pages each tab on its own rows", async () => {
    listMock.mockResolvedValue([...Array.from({ length: 25 }, (_, index) => event(index)), upcoming]);

    const proximos = await render();
    const pasados = await render({ vista: "pasados", pagina: "2" });

    expect(proximos).toContain("Taller futuro");
    expect(proximos).not.toContain('rel="next"');
    expect(pasados).toContain("Página 2 de 3");
    expect(pasados).not.toContain("Taller futuro");
  });

  it("lists the soonest upcoming event first, right after the drafts", async () => {
    const soon = event(102, { title: "Taller pronto", date: "2998-01-01" });
    listMock.mockResolvedValue([upcoming, draft, soon]);
    const html = await render();

    expect(html.indexOf("Borrador nuevo")).toBeLessThan(html.indexOf("Taller pronto"));
    expect(html.indexOf("Taller pronto")).toBeLessThan(html.indexOf("Taller futuro"));
  });

  it("keeps the tab in the links of the no-results message, merged into one query", async () => {
    listMock.mockResolvedValue([]);
    const html = await render({ vista: "pasados", q: "nada", estado: "publicados" });

    expect(html).toContain("con «nada»");
    expect(html).toContain('href="/admin/events?vista=pasados&amp;estado=publicados"');
    expect(html).toContain("Quitar la búsqueda");
    expect(html).not.toMatch(/href="[^"]*\?[^"]*\?/);
  });

  it("shows the seats and the way to the people only on the activities with registration (event-kinds S5), in the same list", async () => {
    listMock.mockResolvedValue([event(1, { title: "Fiesta", date: "2999-01-01" }), event(2, { title: "Taller UNL", date: "2999-01-02", registrationMode: "unl" })]);
    overviewMock.mockResolvedValue({ upcoming: [{ id: "event-2", title: "Taller UNL", capacity: 30, registered: 12, state: "open" }], past: [] });
    const html = await render();
    const row = (title: string) => html.slice(html.indexOf(`>${title}</a>`), html.indexOf("</li>", html.indexOf(`>${title}</a>`)));

    expect(row("Fiesta")).not.toContain("Inscritos");
    expect(row("Taller UNL")).toContain("12 de 30");
    expect(row("Taller UNL")).toContain('href="/admin/registrations?evento=event-2"');
  });

  it("says when a tab is empty and points to the other one", async () => {
    listMock.mockResolvedValue(pastEvents);
    const proximos = await render();

    expect(proximos).toContain("No hay actividades por venir.");
    expect(proximos).toContain('href="/admin/events?vista=pasados"');

    listMock.mockResolvedValue([draft, upcoming]);
    const pasados = await render({ vista: "pasados" });

    expect(pasados).toContain("Todavía no ha pasado ninguna.");
    expect(pasados).not.toContain("Borrador nuevo");
  });
});
