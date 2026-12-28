import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SitePill } from "../../../../app/_components/site-pill";

const html = renderToStaticMarkup(
  createElement(SitePill, { section: "Inscripciones", homeHref: "/inscripciones", homeLabel: "ASO Computación Inscripciones, inicio", siteLinks: [{ href: "https://example.org/", label: "Inicio", wide: true }] }, "cuenta"),
);

describe("the site pill the forum and the registrations share", () => {
  it("leads from the brand to the section's home", () => {
    const brand = html.match(/<a [^>]*aria-label="ASO Computación Inscripciones, inicio"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";

    expect(brand).toContain('href="/inscripciones"');
  });

  it("shows only the mark on a phone, where the sections need the room, with the same accessible name", () => {
    expect(html).toMatch(/aria-label="ASO Computación Inscripciones, inicio"[\s\S]*?<span class="[^"]*\bmax-md:hidden\b[^"]*">ASO Computación<\/span>/);
  });

  it("keeps the current section in view on a phone and leaves the wide links for wider screens", () => {
    expect([...html.matchAll(/<li class="([^"]*)">/g)].map((match) => match[1])).toEqual(["flex max-lg:hidden", "flex"]);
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

  it("carries the section's own account control after the links", () => {
    expect(html.indexOf("cuenta")).toBeGreaterThan(html.indexOf("</ul>"));
  });
});
