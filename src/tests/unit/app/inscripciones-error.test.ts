// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }));

vi.mock("@sentry/nextjs", () => ({ captureException }));

import RegistrationError from "../../../../app/inscripciones/error";
import { click, mount, unmountAll } from "@/tests/support/dom";

let log: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  captureException.mockClear();
  log = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  await unmountAll();
  vi.restoreAllMocks();
});

describe("the registrations error boundary", () => {
  it("announces itself, leads back to the registrations and shows the digest, never the message", async () => {
    const error = Object.assign(new Error("secret database detail"), { digest: "abc123" });
    const host = await mount(createElement(RegistrationError, { error, retry: vi.fn() }));

    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    expect(host.querySelector("a")!.getAttribute("href")).toBe("/inscripciones");
    expect(host.textContent).toContain("Código: abc123");
    expect(host.textContent).not.toContain("secret database detail");
    expect(host.textContent).not.toMatch(/foro|publicó/i);
    expect(log).toHaveBeenCalledWith("Registrations route error", "abc123");
    expect(captureException).toHaveBeenCalledWith(error);
  });

  it("asks the server again when Reintentar is pressed, and shows no reference without a digest", async () => {
    const retry = vi.fn();
    const host = await mount(createElement(RegistrationError, { error: new Error("boom"), retry }));

    await click([...host.querySelectorAll("button")].find((button) => button.textContent === "Reintentar")!);

    expect(retry).toHaveBeenCalledOnce();
    expect(host.textContent).not.toContain("Código");
  });
});
