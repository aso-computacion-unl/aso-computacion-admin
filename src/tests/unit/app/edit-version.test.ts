// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUTOSAVE_DELAY_MS, useControlledForm } from "../../../../app/admin/_components/use-controlled-form";
import type { ActionResult } from "@/interface/admin/action-result";
import { EXPECTED_VERSION_FIELD } from "@/interface/admin/expected-version";
import { click, mount, typeInto, unmountAll } from "@/tests/support/dom";

// registrations-followups-2 S1: a form opened on a stored row sends the version it read; each of its own saves moves it on.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(async () => {
  await unmountAll();
  vi.useRealTimers();
});

type Action = (previous: ActionResult | null, formData: FormData) => Promise<ActionResult>;

function Editor({ action, version, autosave = false }: { action: Action; version?: string; autosave?: boolean }) {
  const { bind, handleSubmit, formRef } = useControlledForm(action, { title: "Hola", isPublished: false }, { version, autosave });

  return createElement(
    "form",
    { ref: formRef, onSubmit: handleSubmit, noValidate: true },
    createElement("input", { "aria-label": "Título", ...bind("title"), required: true }),
    createElement("button", { type: "submit" }, "Guardar cambios"),
  );
}

/** Lets pending saves settle; `setTimeout` is fake here, so the shared `settle` would never resolve. */
const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const title = (host: HTMLElement) => host.querySelector<HTMLInputElement>('input[aria-label="Título"]')!;
const button = (host: HTMLElement) => host.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const sentVersions = (action: ReturnType<typeof vi.fn>) => action.mock.calls.map(([, sent]) => (sent as FormData).get(EXPECTED_VERSION_FIELD));
/** Answers each save with the next version, as `updateEvent` does. */
const versioning = () => {
  let next = 1;

  return vi.fn<Action>(async () => ({ success: true, version: `v${++next}` }));
};

describe("the stored version a form sends", () => {
  it("sends the version it was opened with, then the one each save returned", async () => {
    const action = versioning();
    const host = await mount(createElement(Editor, { action, version: "v1" }));

    await typeInto(title(host), "Hola 2");
    await click(button(host));
    await settle();
    await typeInto(title(host), "Hola 3");
    await click(button(host));
    await settle();

    expect(sentVersions(action)).toEqual(["v1", "v2"]);
  });

  it("moves on after an autosave too, so the next save by hand is not refused as someone else's", async () => {
    const action = versioning();
    const host = await mount(createElement(Editor, { action, version: "v1", autosave: true }));

    await typeInto(title(host), "Hola 2");
    await act(async () => void (await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS)));
    await settle();
    await typeInto(title(host), "Hola 3");
    await click(button(host));
    await settle();

    expect(sentVersions(action)).toEqual(["v1", "v2"]);
  });

  it("holds a save by hand asked for while an autosave is out, and sends it with the version that autosave returned", async () => {
    const answers: ((result: ActionResult) => void)[] = [];
    const action = vi.fn<Action>(() => new Promise((resolve) => void answers.push(resolve)));
    const host = await mount(createElement(Editor, { action, version: "v1", autosave: true }));

    await typeInto(title(host), "Hola 2");
    await act(async () => void (await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS)));
    await typeInto(title(host), "Hola 3");
    await click(button(host));
    await settle();

    // The button's save waits: only the autosave is out, both naming v1 would refuse the second as another admin's.
    expect(sentVersions(action)).toEqual(["v1"]);

    await act(async () => answers[0]!({ success: true, version: "v2" }));
    await settle();

    expect(sentVersions(action)).toEqual(["v1", "v2"]);

    // Answered too: React entangles a pending async transition with the next test's.
    await act(async () => answers[1]!({ success: true, version: "v3" }));
  });

  it("keeps the version after a refused save, so fixing a field and saving again still names what was read", async () => {
    const action = vi.fn<Action>(async () => ({ fieldErrors: { title: "Muy largo" } }));
    const host = await mount(createElement(Editor, { action, version: "v1" }));

    await click(button(host));
    await settle();
    await click(button(host));
    await settle();

    expect(sentVersions(action)).toEqual(["v1", "v1"]);
  });

  it("sends no version from a form that was given none", async () => {
    const action = versioning();
    const host = await mount(createElement(Editor, { action }));

    await click(button(host));
    await settle();

    expect(sentVersions(action)).toEqual([null]);
  });
});
