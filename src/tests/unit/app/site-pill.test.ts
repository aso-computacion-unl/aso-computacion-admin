import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SitePill } from "../../../../app/_components/site-pill";

const html = renderToStaticMarkup(
  createElement(SitePill, { section: "Inscripciones", homeHref: "/inscripciones", homeLabel: "ASO Computación Inscripciones, inicio", siteLinks: [{ href: "https://example.org/", label: "Inicio" }] }, "cuenta"),
);

describe("the site pill the forum and the registrations share", () => {
  it("names its section after the brand, which leads to the section's home", () => {
    const brand = html.match(/<a [^>]*aria-label="ASO Computación Inscripciones, inicio"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";

    expect(brand).toContain('href="/inscripciones"');
    expect(brand).toMatch(/>Inscripciones<\/span><\/a>$/);
  });

  it("shortens the brand to «ASO» on the narrowest phones instead of cutting it, with the same accessible name", () => {
    expect(html).toMatch(/aria-label="ASO Computación Inscripciones, inicio"[\s\S]*?ASO <span class="[^"]*\bmax-\[22\.5rem\]:hidden\b[^"]*">Computación<\/span>/);
  });

  it("lists the site's links and then the section itself, the only one marked as current", () => {
    const list = html.match(/<ul[\s\S]*?<\/ul>/)?.[0] ?? "";

    expect([...list.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)].map((match) => [match[1], match[2]])).toEqual([
      ["https://example.org/", "Inicio"],
      ["/inscripciones", "Inscripciones"],
    ]);
    expect(list.match(/<a [^>]*aria-current="page"[^>]*>/g)).toHaveLength(1);
    expect(list).toMatch(/<a [^>]*aria-current="page"[^>]*>Inscripciones</);
  });

  it("carries the theme toggle and, after it, the section's own account control", () => {
    expect(html.indexOf("data-theme-toggle")).toBeGreaterThan(-1);
    expect(html.indexOf("cuenta")).toBeGreaterThan(html.indexOf("data-theme-toggle"));
  });
});
