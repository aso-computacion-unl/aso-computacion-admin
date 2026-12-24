// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ServiceWorker } from "../../../../app/_components/service-worker";
import { mount, settle, unmountAll } from "@/tests/support/dom";

const register = vi.fn();
const at = (state: DocumentReadyState) => vi.spyOn(document, "readyState", "get").mockReturnValue(state);

beforeEach(() => {
  register.mockReset().mockResolvedValue({});
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { register } });
  vi.stubEnv("NODE_ENV", "production");
});

afterEach(async () => {
  await unmountAll();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("the service worker's registration", () => {
  it("waits for the page to load", async () => {
    at("interactive");
    await mount(createElement(ServiceWorker));
    expect(register).not.toHaveBeenCalled();

    window.dispatchEvent(new Event("load"));
    expect(register).toHaveBeenCalledExactlyOnceWith("/sw.js");
  });

  it("registers at once on a page that has already loaded, and ignores a refusal", async () => {
    at("complete");
    register.mockRejectedValue(new Error("blocked"));
    await mount(createElement(ServiceWorker));
    await settle();

    expect(register).toHaveBeenCalledTimes(1);
  });

  it("does nothing outside production", async () => {
    at("complete");
    vi.stubEnv("NODE_ENV", "development");
    await mount(createElement(ServiceWorker));

    expect(register).not.toHaveBeenCalled();
  });

  it("does nothing in a browser without service workers", async () => {
    at("complete");
    Reflect.deleteProperty(navigator, "serviceWorker");

    await expect(mount(createElement(ServiceWorker))).resolves.toBeDefined();
  });
});
