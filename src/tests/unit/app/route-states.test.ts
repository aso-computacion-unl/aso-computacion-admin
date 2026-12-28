import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// The error boundary reports from an effect, which a server render never runs: run it on the spot.
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), useEffect: (effect: () => void) => effect() }));
vi.mock("../../../../app/_components/brand-mark", () => ({ BrandLogo: () => null }));

const { sessionMock, trashMock } = vi.hoisted(() => ({ sessionMock: vi.fn(), trashMock: vi.fn() }));

vi.mock("@/interface/auth/require-page-session", () => ({ requirePageSession: sessionMock }));
vi.mock("@/interface/admin/trash/trash-admin-read", () => ({ getAdminTrash: trashMock }));
vi.mock("@/interface/admin/trash/actions", () => ({ purgeTrashed: vi.fn(), restoreTrashed: vi.fn() }));

import AdminError from "../../../../app/admin/error";
import AdminNotFound from "../../../../app/admin/not-found";
import NotFound from "../../../../app/not-found";
import AdminTrashPage from "../../../../app/admin/papelera/page";
import { SettingsPreview } from "../../../../app/admin/settings/_components/settings-preview";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("admin error boundary", () => {
  function render(error: Error & { digest?: string }, retry = vi.fn()) {
    return renderToStaticMarkup(createElement(AdminError, { error, retry }));
  }

  it("offers a retry in Spanish and announces itself as an alert", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const html = render(Object.assign(new Error("boom"), { digest: "abc123" }));

    expect(html).toContain('role="alert"');
    expect(html).toContain("Probar de nuevo");
  });

  it("logs the digest and shows it as a reference, never the message or the stack", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = Object.assign(new Error("secret database detail"), { digest: "abc123" });

    const html = render(error);

    expect(log).toHaveBeenCalledWith("Admin route error", "abc123");
    expect(html).toContain("abc123");
    expect(html).not.toContain("secret database detail");
    expect(html).not.toContain("Error:");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret database detail");
  });

  it("shows no reference when the error has no digest", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(render(new Error("boom"))).not.toContain("Código");
  });

  it("calls retry when its button is pressed", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const retry = vi.fn();

    const tree = AdminError({ error: new Error("boom"), retry });
    const button = findButton(tree);

    button.props.onClick?.();

    expect(retry).toHaveBeenCalledTimes(1);
  });
});

interface Element {
  type: unknown;
  props: { children?: unknown; onClick?: () => void };
}

/** The first element in the tree with an `onClick`: the page has a single button. */
function findButton(node: unknown): Element {
  const found = search(node);

  if (!found) throw new Error("no button in the tree");

  return found;
}

function search(node: unknown): Element | undefined {
  if (Array.isArray(node)) return node.map(search).find(Boolean);
  if (typeof node !== "object" || node === null || !("props" in node)) return undefined;

  const element = node as Element;

  return element.props.onClick ? element : search(element.props.children);
}

describe("not-found pages", () => {
  it("sends the admin back to its home", () => {
    const html = renderToStaticMarkup(createElement(AdminNotFound));

    expect(html).toContain("Esto ya no está");
    expect(html).toContain('href="/admin"');
  });

  it("explains a missing URL outside the admin and links to the panel", () => {
    const html = renderToStaticMarkup(createElement(NotFound));

    expect(html).toContain("Página no encontrada");
    expect(html).toContain('href="/admin"');
  });
});

describe("the trash page", () => {
  const render = async (role: "ADMIN" | "EDITOR") => {
    sessionMock.mockResolvedValue({ role });
    trashMock.mockResolvedValue([]);

    return renderToStaticMarkup(await AdminTrashPage());
  };

  it("offers the unused-image cleanup to an administrator only", async () => {
    const admin = await render("ADMIN");
    const editor = await render("EDITOR");

    expect(admin).toContain("Limpiar imágenes sin uso");
    expect(admin).toContain('href="/admin/papelera/imagenes"');
    expect(editor).not.toContain("Limpiar imágenes sin uso");
    expect(editor).not.toContain("/admin/papelera/imagenes");
  });
});

describe("the site settings preview", () => {
  const values = { tagline: "Lema", description: "Descripción", about: "Acerca" };
  const html = (changed: string[]) => renderToStaticMarkup(createElement(SettingsPreview, { values, changed: new Set(changed) }));

  it("shows where each text goes", () => {
    const markup = html([]);

    expect(markup).toContain("ASO Computación");
    for (const text of ["Pestaña del navegador", "Lema", "Portada y buscadores", "Descripción", "Nosotros", "Acerca"]) expect(markup).toContain(text);
    expect(markup).not.toContain("<mark");
  });

  it("highlights only the texts that changed", () => {
    const markup = html(["tagline"]);

    expect(markup.match(/<mark/g)).toHaveLength(1);
    expect(markup).toMatch(/<mark[^>]*>[^<]*Lema<\/mark>/);
  });

  it("leaves out the texts that are empty instead of asking for typing", () => {
    const markup = renderToStaticMarkup(createElement(SettingsPreview, { values: { tagline: "", description: "", about: "" }, changed: new Set<string>() }));

    expect(markup).not.toContain("<dt");
    expect(markup).not.toContain("Escribe");
  });
});
