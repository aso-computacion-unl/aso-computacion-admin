import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const reads = vi.hoisted(() => ({
  session: vi.fn(),
  deploy: vi.fn(),
  events: vi.fn(),
  news: vi.fn(),
  reports: vi.fn(),
  overview: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/interface/auth/require-page-session", () => ({ requirePageSession: reads.session }));
vi.mock("@/interface/admin/deploy-status-admin-read", () => ({ getLastDeployStatus: reads.deploy }));
vi.mock("@/interface/admin/events/events-admin-read", () => ({ getAdminEvents: reads.events }));
vi.mock("@/interface/admin/news/news-admin-read", () => ({ getAdminNewsItems: reads.news }));
vi.mock("@/interface/admin/forum/forum-moderation-read", () => ({ getAdminForumReports: reads.reports }));
vi.mock("@/interface/admin/event-registrations/registrations-overview-admin-read", () => ({ getAdminRegistrationOverview: reads.overview }));
vi.mock("@/interface/admin/audit/audit-admin-read", () => ({ getAuditLogPage: reads.audit }));

import AdminHomePage from "../../../../app/admin/page";

type Role = "ADMIN" | "EDITOR";

const render = async (role: Role = "ADMIN", name = "Alejandro Vera", searchParams: { acceso?: string } = {}) => {
  reads.session.mockResolvedValue({ kind: "user", role, name });

  return renderToStaticMarkup(await AdminHomePage({ searchParams: Promise.resolve(searchParams) }));
};

const draftEvent = { id: "e1", title: "Charla", date: null, datePrecision: "day", isPublished: false, publishAt: null, registrationMode: "none", updatedAt: new Date("2026-10-01T00:00:00Z") };
const row = (overrides: Record<string, unknown> = {}) => ({
  id: "e7",
  slug: "hackathon",
  title: "Hackathon",
  date: "2099-03-10",
  datePrecision: "day",
  mode: "unl",
  capacity: 80,
  registered: 64,
  deadline: null,
  state: "open",
  publication: "live",
  ...overrides,
});
const auditEntry = (id: string, summary: string, overrides: Record<string, unknown> = {}) => ({
  id,
  at: new Date(Date.now() - 12 * 60_000),
  actorKind: "user",
  actorUserId: "u1",
  action: "event.publish",
  entityType: "event",
  entityId: "e1",
  summary,
  ...overrides,
});

/** The markup of one labelled section. */
const section = (html: string, id: string) => {
  const from = html.indexOf(`aria-labelledby="${id}"`);

  return from < 0 ? "" : html.slice(from, html.indexOf("</section>", from));
};
const links = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((match) => match[1]);

beforeEach(() => {
  reads.session.mockReset();
  reads.deploy.mockReset().mockResolvedValue(undefined);
  reads.events.mockReset().mockResolvedValue([]);
  reads.news.mockReset().mockResolvedValue([]);
  reads.reports.mockReset().mockResolvedValue({ total: 0 });
  reads.overview.mockReset().mockResolvedValue({ upcoming: [], past: [] });
  reads.audit.mockReset().mockResolvedValue({ items: [], users: [] });
});

describe("the admin home", () => {
  it("asks what to do, in the one h1, and answers with the four jobs", async () => {
    const html = await render();

    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>¿Qué quieres hacer\?<\/h1>/);
    expect(links(html).slice(0, 4)).toEqual(["/admin/events/new", "/admin/registrations", "/admin/news/new", "/admin/foro/reportes"]);
  });

  it("keeps the notice for an editor sent back from an admin-only page", async () => {
    expect(await render("EDITOR", "Ana", { acceso: "restringido" })).toContain("Esa sección es solo para administradores.");
  });
});

describe("Pendiente", () => {
  it("lists what needs someone, each with its way to do it", async () => {
    reads.reports.mockResolvedValue({ total: 9 });
    reads.events.mockResolvedValue([draftEvent]);
    const html = section(await render(), "home-pending");

    expect(html).toContain("9 por revisar");
    expect(html).toContain('href="/admin/foro/reportes"');
    expect(html).toContain("Charla");
    expect(html).toContain('href="/admin/events/e1/edit"');
  });

  it("says how many more drafts wait when they do not all fit", async () => {
    reads.events.mockResolvedValue(Array.from({ length: 9 }, (_, index) => ({ ...draftEvent, id: `e${index}`, title: `Borrador ${index}` })));

    expect(section(await render(), "home-pending")).toMatch(/Y \d más sin publicar\./);
  });

  it("says everything is up to date when nothing waits", async () => {
    expect(section(await render(), "home-pending")).toContain("Todo al día.");
  });

  it("does not claim everything is up to date when a read failed", async () => {
    for (const read of [reads.events, reads.news, reads.reports, reads.overview]) read.mockRejectedValue(new Error("down"));
    const html = await render();

    expect(html).not.toContain("Todo al día");
    expect(html).toContain("No pudimos leer todo.");
    expect(html).toContain("No pudimos leer las actividades.");
  });
});

describe("Lo que viene", () => {
  const upcoming = (index: number) => ({ ...draftEvent, id: `u${index}`, title: `Taller ${index}`, date: `2099-03-0${index}`, isPublished: true });

  it("shows the next four, with the seats and the people of the ones that take registrations", async () => {
    reads.events.mockResolvedValue([5, 4, 3, 2, 1].map(upcoming));
    reads.overview.mockResolvedValue({ upcoming: [row({ id: "u1" })], past: [] });
    const html = section(await render(), "home-upcoming");

    expect([...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map((match) => match[1])).toEqual(["Taller 1", "Taller 2", "Taller 3", "Taller 4"]);
    expect(html).toContain("64 de 80");
    expect(html).toContain('href="/admin/registrations?evento=u1"');
    expect(html).toContain('href="/admin/events/u2/edit"');
  });

  it("says so when nothing is coming", async () => {
    expect(section(await render(), "home-upcoming")).toContain("No hay actividades por venir.");
  });
});

describe("Últimos cambios", () => {
  it("shows an administrator the five newest changes, who made them and when", async () => {
    reads.audit.mockResolvedValue({
      items: [auditEntry("a1", "Inició sesión", { actorKind: "break_glass", actorUserId: null }), ...Array.from({ length: 6 }, (_, index) => auditEntry(`b${index}`, `Cambio ${index}`))],
      users: [{ id: "u1", name: "María Torres" }],
    });
    const html = section(await render(), "home-changes");

    expect(html.match(/<li/g)).toHaveLength(5);
    expect(html).toMatch(/text-danger">Acceso de emergencia, hace 12 min/);
    expect(html).toContain("María Torres, hace 12 min");
    expect(html).toContain('href="/admin/registro"');
  });

  it("is not read or shown for an editor, who gets no link to a page of the administrator", async () => {
    const html = await render("EDITOR", "Ana");

    expect(html).not.toContain("Últimos cambios");
    expect(reads.audit).not.toHaveBeenCalled();
    expect(links(html).filter((href) => /settings|usuarios|registro/.test(href ?? ""))).toEqual([]);
  });

  it("does not pass a failed read for an empty log", async () => {
    reads.audit.mockRejectedValue(new Error("down"));

    expect(section(await render(), "home-changes")).toContain("No pudimos leer el historial.");
  });
});

describe("La página", () => {
  it("says when it was last updated", async () => {
    reads.deploy.mockResolvedValue({ ok: true, attemptedAt: new Date(Date.now() - 5 * 60_000), httpStatus: 200, errorKind: null });

    expect(section(await render(), "home-site")).toContain("Al día. Se actualizó hace 5 min.");
  });

  it("names a failed update and what it means", async () => {
    reads.deploy.mockResolvedValue({ ok: false, attemptedAt: new Date(Date.now() - 60_000), httpStatus: 500, errorKind: null });
    const html = section(await render(), "home-site");

    expect(html).toContain("HTTP 500");
    expect(html).toContain("El cambio quedó guardado");
  });

  it("says so when the status could not be read", async () => {
    expect(section(await render(), "home-site")).toContain("No pudimos leer la última actualización.");
  });
});
