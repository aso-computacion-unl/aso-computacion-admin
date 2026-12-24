// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }) }));

import { OpenRegistrationForm } from "../../../../app/inscripciones/[slug]/open-registration-form";
import { click, mount, settle, typeInto, unmountAll } from "@/tests/support/dom";

const CORRECT = "¿Correo equivocado? Corregirlo";
const FIELDS = { name: "Ana Pérez", email: "ana@exmaple.com", institution: "Universidad Nacional de Loja", career: "Computación" };

/** Cloudflare's script, already loaded: every rendered widget passes its check at once with a token of its own. */
const turnstile = { render: vi.fn(), reset: vi.fn(), remove: vi.fn() };
let fetchMock: ReturnType<typeof vi.fn>;

const field = <T extends HTMLElement = HTMLInputElement>(host: HTMLElement, name: string) => host.querySelector<T>(`[name="${name}"]`)!;
const correctButton = (host: HTMLElement) => [...host.querySelectorAll("button")].find((button) => button.textContent === CORRECT);
const sentBody = (call: number) => JSON.parse(fetchMock.mock.calls[call]![1].body);

async function submit(host: HTMLElement) {
  await click(host.querySelector('button[type="submit"]')!);
  await settle();
}

async function fill(host: HTMLElement) {
  for (const [name, value] of Object.entries(FIELDS)) await typeInto(field(host, name), value);
  await act(async () => {
    const semester = field<HTMLSelectElement>(host, "semester");

    semester.value = "5";
    semester.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

beforeEach(() => {
  let issued = 0;

  vi.clearAllMocks();
  turnstile.render.mockImplementation((_box: HTMLElement, options: { callback: (token: string) => void }) => {
    issued += 1;
    options.callback(`tok-${issued}`);

    return `widget-${issued}`;
  });
  vi.stubGlobal("turnstile", turnstile);
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true, confirm: "email" }), { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(async () => {
  await unmountAll();
  vi.unstubAllGlobals();
});

describe("correcting a mistyped email after the open registration went out", () => {
  it("names the address and goes back to the form with every value kept and the focus on the email", async () => {
    const host = await mount(createElement(OpenRegistrationForm, { slug: "taller-de-git", siteKey: undefined }));

    await fill(host);
    await submit(host);
    expect(host.querySelector('[role="status"]')!.textContent).toContain(FIELDS.email);

    await click(correctButton(host)!);

    for (const [name, value] of Object.entries(FIELDS)) expect(field(host, name).value).toBe(value);
    expect(field<HTMLSelectElement>(host, "semester").value).toBe("5");
    expect(document.activeElement).toBe(field(host, "email"));
  });

  it("sends the corrected address with a new captcha token, never the spent one", async () => {
    const host = await mount(createElement(OpenRegistrationForm, { slug: "taller-de-git", siteKey: "0x4AAAA" }));

    await settle();
    await fill(host);
    await submit(host);
    expect(sentBody(0)).toMatchObject({ email: FIELDS.email, turnstileToken: "tok-1" });
    expect(turnstile.remove).toHaveBeenCalledWith("widget-1");

    await click(correctButton(host)!);
    await settle();
    await typeInto(field(host, "email"), "ana@example.com");
    await submit(host);

    expect(sentBody(1)).toMatchObject({ email: "ana@example.com", name: FIELDS.name, turnstileToken: "tok-2" });
    expect(host.querySelector('[role="status"]')!.textContent).toContain("ana@example.com");
  });

  it("offers no correction once the event takes no more registrations: there is no form to go back to", async () => {
    const host = document.createElement("div");
    const root = createRoot(host);
    const props = { slug: "taller-de-git", siteKey: undefined };

    document.body.append(host);
    await act(async () => root.render(createElement(OpenRegistrationForm, props)));
    await fill(host);
    await submit(host);
    await act(async () => root.render(createElement(OpenRegistrationForm, { ...props, closedMessage: "Ya no quedan cupos para este evento." })));

    expect(host.textContent).toContain("Revise su correo");
    expect(correctButton(host)).toBeUndefined();
    await act(async () => root.unmount());
    host.remove();
  });
});
