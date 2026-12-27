// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ForumSearch } from "../../../../app/foro/_components/forum-search";
import { ForumSearchShortcut } from "../../../../app/foro/_components/forum-search-shortcut";
import { mount, unmountAll } from "@/tests/support/dom";

let field: HTMLInputElement;
let other: HTMLTextAreaElement;

beforeEach(async () => {
  field = document.createElement("input");
  field.id = "buscar";
  other = document.createElement("textarea");
  document.body.append(field, other);
  await mount(createElement(ForumSearchShortcut, { fieldId: "buscar" }));
});

afterEach(async () => {
  await unmountAll();
  document.body.replaceChildren();
});

/** Presses a key and says whether the page kept it from being typed. */
function press(init: KeyboardEventInit, target: Element = document.body): boolean {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);

  return event.defaultPrevented;
}

describe("the «/» shortcut of the forum search", () => {
  it("focuses the field without typing the slash", () => {
    expect(press({ key: "/" })).toBe(true);
    expect(document.activeElement).toBe(field);
  });

  it("works on a Spanish keyboard, where «/» is Shift+7", () => {
    press({ key: "/", shiftKey: true });

    expect(document.activeElement).toBe(field);
  });

  it("stays a plain key while typing, with a modifier, or for another key", () => {
    expect(press({ key: "/" }, other)).toBe(false);
    for (const init of [{ key: "/", ctrlKey: true }, { key: "/", metaKey: true }, { key: "/", altKey: true }, { key: "7", shiftKey: true }]) expect(press(init)).toBe(false);
    expect(document.activeElement).not.toBe(field);
  });

  it("belongs to the search of the list", async () => {
    await unmountAll();
    const host = await mount(createElement(ForumSearch, { category: undefined, filter: "open", search: "" }));

    expect(press({ key: "/" })).toBe(true);
    expect(document.activeElement).toBe(host.querySelector("#buscar-hilos"));
    expect(host.querySelector("#buscar-hilos")!.getAttribute("aria-keyshortcuts")).toBe("/");
  });

  it("opens the bottom bar's search where the list's field is hidden", () => {
    // jsdom has no layout: a disabled field refuses the focus as one with `display: none` does in a browser.
    field.disabled = true;
    const tab = document.createElement("button");
    tab.id = "abrir-busqueda";
    let opened = 0;
    tab.addEventListener("click", () => opened++);
    document.body.append(tab);

    expect(press({ key: "/" })).toBe(true);
    expect(opened).toBe(1);

    field.disabled = false;
    press({ key: "/" });
    expect(opened).toBe(1);
  });

  it("stops listening when it leaves the page", async () => {
    await unmountAll();

    expect(press({ key: "/" })).toBe(false);
  });
});
