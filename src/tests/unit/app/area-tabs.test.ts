// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AreaHead } from "../../../../app/admin/_components/area-tabs";
import { mount, unmountAll } from "@/tests/support/dom";

type Props = Parameters<typeof AreaHead>[0];

/** The document the markup parses to, so a test reads links and attributes instead of matching strings. */
const parse = (props: Props) => {
  const host = document.createElement("div");

  host.innerHTML = renderToStaticMarkup(createElement(AreaHead, props));

  return host;
};

const tabs = (host: HTMLElement) => [...host.querySelectorAll<HTMLAnchorElement>("[data-slot='tab-strip'] > nav > ul > li > a")].map((a) => [a.textContent, a.getAttribute("href")]);

afterEach(unmountAll);

describe("the head of a section", () => {
  it("names the section in the h1 and lists its pages as tabs", () => {
    const host = parse({ area: "actividades", current: "/admin/events", role: "EDITOR" });

    expect(host.querySelector("h1")?.textContent).toBe("Actividades");
    expect(tabs(host)).toEqual([
      ["Actividades", "/admin/events"],
      ["Inscritos", "/admin/registrations"],
    ]);
  });

  it("covers what the public page shows, with its texts only for an administrator", () => {
    const all = [
      ["Preguntas", "/admin/faqs"],
      ["Directiva", "/admin/board"],
      ["Qué hacemos", "/admin/pillars"],
      ["Aliados", "/admin/sponsors"],
      ["Redes", "/admin/socials"],
      ["Comandos", "/admin/commands"],
      ["Textos", "/admin/settings"],
    ];

    expect(tabs(parse({ area: "pagina", current: "/admin/faqs", role: "ADMIN" }))).toEqual(all);
    expect(tabs(parse({ area: "pagina", current: "/admin/faqs", role: "EDITOR" }))).toEqual(all.slice(0, -1));
  });

  it("hides the admin-only pages of Ajustes from an editor", () => {
    expect(tabs(parse({ area: "ajustes", current: "/admin/sesiones", role: "ADMIN" }))).toEqual([
      ["Equipo", "/admin/usuarios"],
      ["Mis sesiones", "/admin/sesiones"],
      ["Historial", "/admin/registro"],
      ["Papelera", "/admin/papelera"],
    ]);
    expect(tabs(parse({ area: "ajustes", current: "/admin/papelera", role: "EDITOR" }))).toEqual([
      ["Mis sesiones", "/admin/sesiones"],
      ["Papelera", "/admin/papelera"],
    ]);
  });

  it("marks only the current tab with aria-current=page", () => {
    const host = parse({ area: "pagina", current: "/admin/board", role: "ADMIN" });

    expect([...host.querySelectorAll("[aria-current]")].map((el) => [el.textContent, el.getAttribute("aria-current")])).toEqual([["Directiva", "page"]]);
  });

  it("puts the page's action beside the name, once", () => {
    const host = parse({ area: "pagina", current: "/admin/faqs", role: "EDITOR", action: createElement("a", { href: "/admin/faqs/new" }, "Agregar") });

    expect(host.querySelectorAll("header a[href='/admin/faqs/new']")).toHaveLength(1);
  });
});

describe("the strip on a phone", () => {
  it("scrolls sideways inside its own box instead of widening the page", () => {
    const strip = parse({ area: "pagina", current: "/admin/faqs", role: "ADMIN" }).querySelector("[data-slot='tab-strip']") as HTMLElement;

    expect(strip.className).toContain("overflow-x-auto");
    expect(strip.className).toContain("min-w-0");
  });

  it("starts scrolled to the current tab, so a tab past the edge is in sight", async () => {
    // jsdom has no layout: a 200px strip, and the current tab 100px wide at 400px.
    const sizes = { clientWidth: 200, offsetWidth: 100, offsetLeft: 400 } as const;
    const spies = Object.entries(sizes).map(([name, value]) => vi.spyOn(HTMLElement.prototype, name as "clientWidth", "get").mockReturnValue(value as never));

    const host = await mount(createElement(AreaHead, { area: "ajustes", current: "/admin/papelera", role: "ADMIN" }));

    for (const spy of spies) spy.mockRestore();
    expect(host.querySelector("[data-slot='tab-strip']")!.scrollLeft).toBe(350);
  });
});
