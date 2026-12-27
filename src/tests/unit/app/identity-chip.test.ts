import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { IdentityChip, chipName } from "../../../../app/_components/identity-chip";

const FULL = "Alejandro Emanuel Padilla Encalada";

describe("chipName", () => {
  it("keeps the first given name and the first surname of a four-part name, so it fits the top bar", () => {
    expect(chipName(FULL)).toBe("Alejandro Padilla");
    expect(chipName("  María   José  Pérez   Gómez ")).toBe("María Pérez");
  });

  it("leaves names of up to three parts whole, since it cannot tell a second given name from a second surname", () => {
    expect(chipName("Ana Pérez")).toBe("Ana Pérez");
    expect(chipName("Ana Pérez Gómez")).toBe("Ana Pérez Gómez");
    expect(chipName("Ana")).toBe("Ana");
  });
});

describe("IdentityChip", () => {
  const html = renderToStaticMarkup(createElement(IdentityChip, { name: FULL, roleLabel: "Administrador", signOut: null }));

  it("shows the short name in the bar, with the full one as its tooltip", () => {
    expect(html).toMatch(/<span title="Alejandro Emanuel Padilla Encalada"[^>]*>Alejandro Padilla<\/span>/);
  });

  it("names the person in full inside the menu on every screen size", () => {
    expect(html).toMatch(/<span class="text-sm font-semibold wrap-anywhere">Alejandro Emanuel Padilla Encalada<\/span>/);
  });

  it("names the button by the text it shows, which a phone hides only from sight", () => {
    const button = html.match(/<button [^>]*aria-haspopup="true"[\s\S]*?<\/button>/)?.[0] ?? "";
    const spoken = button.replace(/<span aria-hidden="true"[^>]*>[^<]*<\/span>/g, "").replace(/<[^>]*>/g, "");

    expect(button.match(/<button [^>]*>/)?.[0]).not.toContain("aria-label");
    expect(spoken.trim()).toBe("Menú de cuenta: Alejandro Padilla Administrador");
    expect(button).not.toMatch(/class="[^"]*(?<![\w-])hidden[^"]*"[^>]*>(Alejandro|Administrador)/);
  });

  it("keeps the header's look and opens downwards unless it is given a tab's: the admin and the registrations use it so", () => {
    expect(html.match(/<button [^>]*aria-haspopup="true"[^>]*>/)?.[0]).toContain(
      'class="flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2.5 rounded px-1.5 transition-colors duration-150 ease-out in-data-[area=admin]:rounded-full hover:bg-foreground/8 aria-expanded:bg-foreground/8 sm:justify-start sm:px-2"',
    );
    expect(html.match(/<div [^>]*hidden=""[^>]*>/)?.[0]).toContain('class="absolute top-full right-0 z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-lg bg-card p-2 shadow-[0_14px_32px_-10px_rgb(0_0_0/0.55)]"');
  });

  it("names the emergency session by its label", () => {
    const emergency = renderToStaticMarkup(createElement(IdentityChip, { roleLabel: "Emergencia", emergency: true, signOut: null }));
    const button = emergency.match(/<button [^>]*aria-haspopup="true"[\s\S]*?<\/button>/)?.[0] ?? "";

    expect(button.replace(/<[^>]*>/g, "").trim()).toBe("Menú de cuenta: Emergencia");
  });

  it("puts the way to install the app, where the product has one, between the theme and the sign-out", () => {
    const slot = (name: string) => createElement("button", { type: "button" }, name);
    const menu = renderToStaticMarkup(createElement(IdentityChip, { name: FULL, roleLabel: "Estudiante UNL", install: slot("Instalar"), signOut: slot("Salir") }));

    expect(menu).toContain("Modo oscuro");
    expect(menu.indexOf("Modo oscuro")).toBeLessThan(menu.indexOf("Instalar"));
    expect(menu.indexOf("Instalar")).toBeLessThan(menu.indexOf("Salir"));
  });

  it("puts the account's own links, where the product has them, before the theme", () => {
    const menu = renderToStaticMarkup(createElement(IdentityChip, { name: FULL, roleLabel: "Editor", links: createElement("a", { href: "/admin/sesiones" }, "Mis sesiones"), signOut: null }));

    expect(menu).toContain("Mis sesiones");
    expect(menu.indexOf("Mis sesiones")).toBeLessThan(menu.indexOf("Modo oscuro"));
  });
});
