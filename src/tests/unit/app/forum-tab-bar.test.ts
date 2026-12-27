// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { place } = vi.hoisted(() => ({ place: { pathname: "/foro", query: "" } }));

vi.mock("next/navigation", () => ({
  usePathname: () => place.pathname,
  useSearchParams: () => new URLSearchParams(place.query),
}));

import { ForumTabBar } from "../../../../app/foro/_components/forum-tab-bar";
import { click, mount, unmountAll } from "@/tests/support/dom";

const CATEGORIES = [
  { slug: "general", name: "General" },
  { slug: "materias", name: "Materias" },
];

/** The bar as the layout mounts it, on a page with something to tap outside of it. */
async function open(path: string, categories = CATEGORIES): Promise<HTMLElement> {
  const [pathname = "", query = ""] = path.split("?");
  Object.assign(place, { pathname, query });

  return mount(createElement("div", null, createElement("a", { href: "#afuera", id: "afuera" }, "Afuera"), createElement(ForumTabBar, { categories, account: createElement("button", { type: "button" }, "Cuenta") })));
}

const bar = (host: HTMLElement) => host.querySelector<HTMLElement>("nav.forum-tab-bar")!;
/** What a screen reader is told: the text that is not `aria-hidden`. */
function nameOf(control: Element): string {
  const spoken = control.cloneNode(true) as Element;
  for (const unseen of spoken.querySelectorAll('[aria-hidden="true"]')) unseen.remove();

  return spoken.textContent!.replace(/\s+/g, " ").trim();
}
const tab = (host: HTMLElement, name: string) => [...bar(host).querySelectorAll<HTMLElement>("li > a, li > button, li > div > button")].find((control) => nameOf(control) === name);
const searchTab = (host: HTMLElement) => tab(host, "Buscar")!;
const searchPanel = (host: HTMLElement) => document.getElementById(searchTab(host).getAttribute("aria-controls")!)!;
const searchField = (host: HTMLElement) => searchPanel(host).querySelector<HTMLInputElement>('input[type="search"]')!;
/** Presses a key and says whether the page kept it from being typed. */
async function press(key: string, target: Element = document.body): Promise<boolean> {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  await act(async () => void target.dispatchEvent(event));

  return event.defaultPrevented;
}

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(async () => {
  await unmountAll();
  document.body.replaceChildren();
});

describe("the forum's bottom bar", () => {
  it("shows only at the forum's phone sizes, with its tabs in order", async () => {
    const host = await open("/foro");

    expect(bar(host).classList).toContain("forum-phone-only");
    expect(bar(host).getAttribute("aria-label")).toBe("Foro");
    expect([...bar(host).querySelectorAll("ul > li")].map((item) => nameOf(item.querySelector("a, button")!))).toEqual(["Preguntas", "Buscar", "Preguntar o proponer", "Responder", "Cuenta"]);
  });

  it("leads to the list with «Preguntas», the current tab on the list and inside a thread only", async () => {
    for (const [path, current] of [["/foro", "page"], ["/foro?categoria=materias", "page"], ["/foro/hilo/t1", "page"], ["/foro/c/materias/nuevo", null], ["/foro/otra-cosa", null]] as const) {
      const host = await open(path);

      expect(tab(host, "Preguntas")!.getAttribute("href"), path).toBe("/foro");
      expect(tab(host, "Preguntas")!.getAttribute("aria-current"), path).toBe(current);
      await unmountAll();
    }
  });
});

describe("«Buscar»", () => {
  it("opens the search with the caret already in it when the tap ends: iOS opens the keyboard only within the gesture", async () => {
    const host = await open("/foro/hilo/t1");
    let focused: Element | null = null;

    expect(searchPanel(host).hidden).toBe(true);
    expect(searchTab(host).getAttribute("aria-expanded")).toBe("false");

    await act(async () => {
      searchTab(host).click();
      focused = document.activeElement;
    });

    expect(focused).toBe(searchField(host));
    expect(searchPanel(host).hidden).toBe(false);
    expect(searchTab(host).getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps the panel outside the bar, which is moved off the screen while the field has the focus", async () => {
    const host = await open("/foro");

    expect(bar(host).contains(searchPanel(host))).toBe(false);
  });

  it("closes with Escape, which gives the focus back to the button", async () => {
    const host = await open("/foro");
    await click(searchTab(host));
    await press("Escape", searchField(host));

    expect(searchPanel(host).hidden).toBe(true);
    expect(document.activeElement).toBe(searchTab(host));
  });

  it("closes with a tap outside or on tabbing away, and stays open for what happens inside it", async () => {
    const host = await open("/foro");
    const outside = host.querySelector<HTMLElement>("#afuera")!;

    await click(searchTab(host));
    await act(async () => void searchPanel(host).querySelector("button")!.focus());
    expect(searchPanel(host).hidden).toBe(false);
    await act(async () => void outside.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    expect(searchPanel(host).hidden).toBe(true);
    expect(document.activeElement).not.toBe(searchField(host));

    await click(searchTab(host));
    await act(async () => outside.focus());
    expect(searchPanel(host).hidden).toBe(true);
    expect(document.activeElement).toBe(outside);
  });

  it("closes from its own button too", async () => {
    const host = await open("/foro");

    await click(searchTab(host));
    await act(async () => void searchTab(host).dispatchEvent(new Event("pointerdown", { bubbles: true })));
    await click(searchTab(host));

    expect(searchPanel(host).hidden).toBe(true);
  });

  it("searches inside the list's category and state from the list, and in every open question from anywhere else", async () => {
    const carried = (host: HTMLElement) => [...searchPanel(host).querySelectorAll<HTMLInputElement>('input[type="hidden"]')].map((field) => [field.name, field.value]);
    const list = await open("/foro?categoria=materias&estado=resueltos&q=wsl2&pagina=2");

    expect(searchPanel(list).querySelector("form")!.getAttribute("action")).toBe("/foro");
    expect(carried(list)).toEqual([["categoria", "materias"], ["estado", "resueltos"]]);
    expect(searchField(list).value).toBe("wsl2");

    await unmountAll();
    const thread = await open("/foro/hilo/t1?categoria=materias&q=wsl2");

    expect(searchPanel(thread).querySelector("form")!.getAttribute("action")).toBe("/foro");
    expect(carried(thread)).toEqual([]);
    expect(searchField(thread).value).toBe("");
  });

  it("has its own field id and leaves «/» alone: the list's search owns the shortcut, and a thread has none", async () => {
    const host = await open("/foro/hilo/t1");

    expect(searchField(host).id).not.toBe("buscar-hilos");
    expect(searchPanel(host).querySelector("label")!.htmlFor).toBe(searchField(host).id);
    expect(searchField(host).hasAttribute("aria-keyshortcuts")).toBe(false);
    expect(await press("/")).toBe(false);
    expect(document.activeElement).not.toBe(searchField(host));
  });
});

describe("«Preguntar»", () => {
  it("asks for the category, named «Preguntar o proponer» and showing «Preguntar»", async () => {
    const host = await open("/foro");
    const button = tab(host, "Preguntar o proponer")!;
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;

    expect(button.querySelector(".sr-only")!.textContent).toBe(" o proponer");
    expect(panel.hidden).toBe(true);
    await click(button);
    expect(panel.hidden).toBe(false);
    expect(panel.classList).toContain("forum-tab-panel");
    expect([...panel.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual(["/foro/c/general/nuevo", "/foro/c/materias/nuevo"]);
  });

  it("goes straight to the category the list is narrowed to, when it exists, and to the only one there is", async () => {
    expect(tab(await open("/foro?categoria=materias"), "Preguntar o proponer")!.getAttribute("href")).toBe("/foro/c/materias/nuevo");
    await unmountAll();
    expect(tab(await open("/foro?categoria=no-existe"), "Preguntar o proponer")!.getAttribute("aria-haspopup")).toBe("true");
    await unmountAll();
    expect(tab(await open("/foro/hilo/t1", CATEGORIES.slice(0, 1)), "Preguntar o proponer")!.getAttribute("href")).toBe("/foro/c/general/nuevo");
  });

  it("is the current tab on the page it leads to", async () => {
    const link = tab(await open("/foro/c/materias/nuevo"), "Preguntar o proponer")!;

    expect(link.getAttribute("href")).toBe("/foro/c/materias/nuevo");
    expect(link.getAttribute("aria-current")).toBe("page");
    await unmountAll();
    expect(tab(await open("/foro?categoria=materias"), "Preguntar o proponer")!.hasAttribute("aria-current")).toBe(false);
  });

  it("is left out while there is no category to publish in", async () => {
    const host = await open("/foro", []);

    expect(tab(host, "Preguntar o proponer")).toBeUndefined();
    expect(tab(host, "Buscar")).toBeDefined();
  });
});

describe("«Responder»", () => {
  it("shares a place with «Preguntar», which forum.css gives to one of the two", async () => {
    const host = await open("/foro/hilo/t1");

    expect(tab(host, "Responder")!.closest("li")!.classList).toContain("forum-tab-reply");
    expect(tab(host, "Preguntar o proponer")!.closest("li")!.classList).toContain("forum-tab-new");
  });

  it("leads to the reply form and puts the caret in it, like the reply pill", async () => {
    const host = await open("/foro/hilo/t1");
    const form = document.createElement("div");
    form.id = "responder";
    form.innerHTML = "<form><textarea></textarea></form>";
    document.body.append(form);

    expect(tab(host, "Responder")!.getAttribute("href")).toBe("#responder");
    await click(tab(host, "Responder")!);
    expect(document.activeElement).toBe(form.querySelector("textarea"));
  });
});
