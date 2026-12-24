// @vitest-environment jsdom
import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { click, mount, unmountAll } from "@/tests/support/dom";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";
const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/137.0.0.0 Mobile/15E148 Safari/604.1";
const IPHONE_WEBVIEW = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 380.0";

const browser = ({ userAgent, touchPoints = 0, standalone = false }: { userAgent?: string; touchPoints?: number; standalone?: boolean }) => {
  if (userAgent) vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: touchPoints });
  window.matchMedia = ((query: string) => ({ matches: standalone && query === "(display-mode: standalone)" })) as typeof window.matchMedia;
};

/** The offer lives in the module, like in the browser: each test loads it fresh. */
const loadInstallApp = async () => (await import("../../../../app/_components/install-app")).InstallApp;

/** Chromium's event, as the browser sends it: once, before or after the page is hydrated. */
const offerInstall = async () => {
  const prompt = vi.fn(async () => ({ outcome: "accepted" }));
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt });
  await act(async () => void window.dispatchEvent(event));

  return { event, prompt };
};

const entry = (host: HTMLElement) => host.querySelector("button");

beforeEach(() => {
  vi.resetModules();
  browser({});
});

afterEach(async () => {
  await unmountAll();
  vi.restoreAllMocks();
});

describe("«Instalar la app» in Chromium", () => {
  it("is not there while the browser offers nothing", async () => {
    const host = await mount(createElement(await loadInstallApp()));

    expect(host.innerHTML).toBe("");
  });

  it("keeps an offer that arrives before the entry is on screen, and holds back the browser's own banner", async () => {
    const InstallApp = await loadInstallApp();
    const { event, prompt } = await offerInstall();
    const host = await mount(createElement(InstallApp));

    expect(event.defaultPrevented).toBe(true);
    expect(entry(host)?.textContent).toBe("Instalar la app");
    expect(prompt).not.toHaveBeenCalled();
  });

  it("opens the browser's dialog on click and goes away, because an offer works only once", async () => {
    const host = await mount(createElement(await loadInstallApp()));
    const { prompt } = await offerInstall();

    await click(entry(host)!);

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(entry(host)).toBeNull();
  });

  it("goes away when the app is installed from the browser's own menu", async () => {
    const host = await mount(createElement(await loadInstallApp()));
    await offerInstall();
    await act(async () => void window.dispatchEvent(new Event("appinstalled")));

    expect(entry(host)).toBeNull();
  });

  it("is not there inside the installed app", async () => {
    browser({ standalone: true });
    const host = await mount(createElement(await loadInstallApp()));
    await offerInstall();

    expect(entry(host)).toBeNull();
  });
});

describe("«Instalar la app» on iPhone and iPad", () => {
  it.each([
    ["iPhone", { userAgent: IPHONE, touchPoints: 5 }],
    ["iPad, which calls itself a Mac", { userAgent: MAC, touchPoints: 5 }],
  ])("opens and closes the steps in Safari on %s", async (_device, device) => {
    browser(device);
    const host = await mount(createElement(await loadInstallApp()));
    const steps = () => document.getElementById(entry(host)!.getAttribute("aria-controls")!)!;

    expect(entry(host)!.getAttribute("aria-expanded")).toBe("false");
    expect(steps().hidden).toBe(true);

    await click(entry(host)!);
    expect(entry(host)!.getAttribute("aria-expanded")).toBe("true");
    expect(steps().hidden).toBe(false);
    expect(steps().textContent).toBe("Toque Compartir y luego «Agregar a inicio».");

    await click(entry(host)!);
    expect(steps().hidden).toBe(true);
  });

  it.each([
    ["Safari on a Mac", { userAgent: MAC }],
    ["Chrome on iPhone", { userAgent: IPHONE_CHROME, touchPoints: 5 }],
    ["a browser inside another app", { userAgent: IPHONE_WEBVIEW, touchPoints: 5 }],
    ["the installed app", { userAgent: IPHONE, touchPoints: 5, standalone: true }],
  ])("is not there in %s", async (_browser, device) => {
    browser(device);
    const host = await mount(createElement(await loadInstallApp()));

    expect(host.innerHTML).toBe("");
  });
});

describe("«Instalar la app» on the server", () => {
  it("renders nothing, so it only appears once the browser is known", async () => {
    browser({ userAgent: IPHONE, touchPoints: 5 });

    expect(renderToStaticMarkup(createElement(await loadInstallApp()))).toBe("");
  });
});
