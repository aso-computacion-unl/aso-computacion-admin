// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider, useToast } from "../../../../app/admin/_components/toast";
import { click, mount, unmountAll } from "@/tests/support/dom";

const undoOf = { first: vi.fn(), second: vi.fn() };

function Notifier() {
  const { notify } = useToast();
  const add = (name: keyof typeof undoOf) => createElement("button", { id: name, onClick: () => notify(name, { label: "Deshacer", onAction: undoOf[name] }) }, name);

  return createElement("div", null, add("first"), add("second"), createElement("button", { id: "plain", onClick: () => notify("plain") }), createElement("textarea"));
}

const pressUndo = (target: EventTarget = document.body, init: KeyboardEventInit = {}) =>
  act(async () => void target.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true, ...init })));

afterEach(async () => {
  await unmountAll();
  vi.clearAllMocks();
});

describe("Ctrl+Z on a toast that can be undone", () => {
  it("presses the button of the newest one, once each, and the button says so", async () => {
    const host = await mount(createElement(ToastProvider, null, createElement(Notifier)));

    await click(host.querySelector("#first")!);
    await click(host.querySelector("#second")!);
    await click(host.querySelector("#plain")!);
    expect([...host.querySelectorAll("li button")].filter((button) => button.getAttribute("aria-keyshortcuts") === "Control+Z")).toHaveLength(1);

    await pressUndo();
    expect(undoOf.second).toHaveBeenCalledTimes(1);
    expect(undoOf.first).not.toHaveBeenCalled();

    await pressUndo();
    await pressUndo();
    expect(undoOf.first).toHaveBeenCalledTimes(1);
    expect(undoOf.second).toHaveBeenCalledTimes(1);
  });

  it("belongs to the text while somebody writes, and needs Ctrl", async () => {
    const host = await mount(createElement(ToastProvider, null, createElement(Notifier)));

    await click(host.querySelector("#first")!);
    await pressUndo(host.querySelector("textarea")!);
    await pressUndo(document.body, { ctrlKey: false });

    expect(undoOf.first).not.toHaveBeenCalled();
  });
});
