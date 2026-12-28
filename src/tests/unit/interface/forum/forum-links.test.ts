import { describe, expect, it } from "vitest";

import { feedHref, newThreadHref } from "@/interface/forum/forum-links";

describe("feedHref", () => {
  it("is /foro for the default tab, every category and the first page", () => {
    expect(feedHref()).toBe("/foro");
    expect(feedHref({ filter: "recent", page: 1 })).toBe("/foro");
  });

  it("names each tab in the address", () => {
    expect(feedHref({ filter: "popular" })).toBe("/foro?estado=populares");
    expect(feedHref({ filter: "unanswered" })).toBe("/foro?estado=sin-responder");
  });

  it("carries the category, the solved tab and the page", () => {
    expect(feedHref({ category: "materias" })).toBe("/foro?categoria=materias");
    expect(feedHref({ filter: "solved" })).toBe("/foro?estado=resueltos");
    expect(feedHref({ category: "materias", filter: "solved", page: 2 })).toBe("/foro?categoria=materias&estado=resueltos&pagina=2");
  });

  it("carries the search with the category, the tab and the page, encoded, and leaves an empty one out", () => {
    expect(feedHref({ search: "punteros" })).toBe("/foro?q=punteros");
    expect(feedHref({ category: "materias", filter: "solved", search: "a&b c%", page: 2 })).toBe("/foro?categoria=materias&estado=resueltos&q=a%26b+c%25&pagina=2");
    expect(feedHref({ search: "" })).toBe("/foro");
  });
});

describe("newThreadHref", () => {
  it("leads to the form in its category, with the words of a search as its title", () => {
    expect(newThreadHref("materias")).toBe("/foro/c/materias/nuevo");
    expect(newThreadHref("materias", "punteros & C")).toBe("/foro/c/materias/nuevo?titulo=punteros+%26+C");
  });
});
