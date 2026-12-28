import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { read } = vi.hoisted(() => ({ read: vi.fn() }));

vi.mock("@/interface/admin/audit/audit-admin-read", () => ({ getAuditLogPage: read }));

import AdminAuditPage from "../../../../app/admin/registro/page";

const entry = (overrides: Record<string, unknown>) => ({
  id: "log-1",
  at: new Date(),
  actorKind: "break_glass",
  actorUserId: null,
  action: "event.update",
  entityType: "event",
  entityId: "9f3c2a71-5b8e-4d0a-9c11-2e7d4a6b8f10",
  summary: "Cambió un evento",
  ...overrides,
});

const render = async (items: unknown[], filters: { entityType?: string; actor?: string } = {}) => {
  read.mockResolvedValue({ items, total: items.length, page: 1, pageCount: 1, entityTypes: ["event", "preview"], filters, users: [] });

  return renderToStaticMarkup(await AdminAuditPage({ searchParams: Promise.resolve({}) }));
};

describe("the audit log page", () => {
  it("opens with the Ajustes tabs, Historial lit", async () => {
    const html = await render([]);

    expect(html).toContain('aria-label="Ajustes"');
    expect(html).toMatch(/<a[^>]*href="\/admin\/registro"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/admin\/registro"/);
    expect(html).toContain('href="/admin/usuarios"');
  });

  it("says when there is nothing, and when it is the filter that leaves nothing", async () => {
    expect(await render([])).toContain("Todavía no hay cambios.");
    expect(await render([], { entityType: "event" })).toContain("Nada con ese filtro.");
  });
});

describe("the audit log rows", () => {
  it("keeps the internal code and the id out of the line, as the tooltip of the human label (U13)", async () => {
    const html = await render([entry({})]);

    expect(html).toMatch(/<span title="event\.update 9f3c2a71-[^"]+">Evento<\/span>/);
    expect(html.replace(/<[^>]*>/g, "")).not.toMatch(/event\.update|9f3c2a71/);
  });

  it("shows the raw type when it has no human label", async () => {
    expect(await render([entry({ action: "gadget.update", entityType: "gadget", entityId: null })])).toContain('<span title="gadget.update">gadget</span>');
  });

  it("names a preview code row 'Vista previa'", async () => {
    const html = await render([entry({ action: "preview.token_create", entityType: "preview", entityId: "24h", summary: "Código de vista previa generado (24 horas)" })]);

    expect(html).toMatch(/<span title="preview\.token_create[^"]*">Vista previa<\/span>/);
    expect(html).not.toContain("#24h");
  });
});

describe("the audit log layout", () => {
  it("titles each day as a heading", async () => {
    expect(await render([entry({})])).toMatch(/<h2[^>]*id="day-[^"]+"[^>]*>Hoy<\/h2>/);
  });

  it("filters by what and by whom with one submit, before the entries", async () => {
    const html = await render([entry({})]);
    const form = html.match(/<form[^>]*aria-label="Filtrar el historial"[\s\S]*?<\/form>/)?.[0] ?? "";

    expect(form).toContain('name="tipo"');
    expect(form).toContain('name="actor"');
    expect(form.match(/type="submit"/g)).toHaveLength(1);
    expect(html.indexOf("<form")).toBeLessThan(html.indexOf('aria-label="Historial de cambios"'));
  });

  it("offers to drop the filter only while one is active", async () => {
    expect(await render([entry({})])).not.toContain("Quitar filtros");
    expect(await render([entry({})], { entityType: "event" })).toContain("Quitar filtros");
  });
});
