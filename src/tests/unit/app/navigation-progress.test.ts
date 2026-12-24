// @vitest-environment jsdom
import { act, createElement, startTransition, useSyncExternalStore, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** What the router has on screen; `arrive` changes it the way a finished navigation does. */
const screenAt = vi.hoisted(() => ({ url: "/admin/events", listeners: new Set<() => void>() }));
const sentryStart = vi.hoisted(() => vi.fn());
const started = vi.hoisted((): { link: (href: string) => void } => ({ link: () => undefined }));

function useScreenUrl() {
  const subscribe = (listener: () => void) => {
    screenAt.listeners.add(listener);

    return () => screenAt.listeners.delete(listener);
  };

  return new URL(useSyncExternalStore(subscribe, () => screenAt.url), "http://localhost");
}

vi.mock("next/navigation", () => ({
  usePathname: () => useScreenUrl().pathname,
  useSearchParams: () => useScreenUrl().searchParams,
  useRouter: () => ({ push: (href: string) => started.link(href) }),
}));
// Like the real link: its own handler starts the navigation unless the click was cancelled.
vi.mock("next/link", () => ({
  default: ({ href, onClick, ...props }: ComponentProps<"a"> & { href: string }) =>
    createElement("a", {
      ...props,
      href,
      onClick: (event) => {
        onClick?.(event);
        if (!event.defaultPrevented) started.link(href);
        event.preventDefault();
      },
    }),
}));
vi.mock("@sentry/nextjs", () => ({ init: vi.fn(), captureRouterTransitionStart: sentryStart }));

import { NavigationProgress } from "../../../../app/_components/navigation-progress";
import { GuardedLink, UnsavedChangesProvider } from "../../../../app/admin/_components/unsaved-changes";
import { useControlledForm } from "../../../../app/admin/_components/use-controlled-form";
import { onRouterTransitionStart } from "../../../../instrumentation-client";
import { click, mount, typeInto, unmountAll } from "@/tests/support/dom";

const bar = () => document.querySelector<HTMLElement>('[data-slot="navigation-progress"]');
const wait = (ms: number) => act(async () => vi.advanceTimersByTime(ms));
/** Next calls the hook inside a transition, where a state change would wait for the very page being loaded. */
const start = (url: string, type: "push" | "replace" | "traverse" = "push") => act(async () => startTransition(() => onRouterTransitionStart(url, type)));
const arrive = (url: string) =>
  act(async () => {
    screenAt.url = url;
    for (const listener of screenAt.listeners) listener();
  });

beforeEach(() => {
  vi.useFakeTimers();
  sentryStart.mockClear();
  screenAt.url = "/admin/events?estado=borrador";
  started.link = (href) => onRouterTransitionStart(href, "push");
});

afterEach(async () => {
  await unmountAll();
  vi.useRealTimers();
});

describe("the navigation progress bar", () => {
  it("shows only once a navigation lasts, and goes away when the page arrives", async () => {
    await mount(createElement(NavigationProgress));
    await start("/admin/news");
    await wait(100);
    expect(bar()).toBeNull();

    await wait(100);
    expect(bar()).not.toBeNull();

    await arrive("/admin/news");
    expect(bar()).toBeNull();
  });

  it("never shows for a page that arrives at once, nor on coming back to the page a slow one left", async () => {
    await mount(createElement(NavigationProgress));
    await start("/admin/news");
    await wait(50);
    await arrive("/admin/news");
    await wait(20_000);
    expect(bar()).toBeNull();

    await start("/admin/events?estado=borrador");
    await wait(200);
    await arrive("/admin/events?estado=borrador");
    await arrive("/admin/news");
    expect(bar()).toBeNull();
  });

  it("ends when only the search changes", async () => {
    await mount(createElement(NavigationProgress));
    await start("?estado=publicado", "replace");
    await wait(200);
    expect(bar()).not.toBeNull();

    await arrive("/admin/events?estado=publicado");
    expect(bar()).toBeNull();
  });

  it.each(["/admin/events?estado=borrador", "/admin/events?estado=borrador#lista", "http://localhost/admin/events?estado=borrador"])("ignores %s, which is already open", async (url) => {
    await mount(createElement(NavigationProgress));
    await start(url);
    await wait(200);

    expect(bar()).toBeNull();
  });

  it("shows for Back, when the address bar already has the page being loaded", async () => {
    await mount(createElement(NavigationProgress));
    window.history.pushState(null, "", "/admin/news");
    await start("http://localhost/admin/news", "traverse");
    await wait(200);
    window.history.pushState(null, "", "/");

    expect(bar()).not.toBeNull();
  });

  it("goes away when the visitor changes their mind and stays on the open page", async () => {
    await mount(createElement(NavigationProgress));
    await start("/admin/news");
    await wait(200);
    await start("/admin/events?estado=borrador");
    await wait(0);

    expect(bar()).toBeNull();
  });

  it("gives up after a while: a redirect back to the same page changes nothing it could notice", async () => {
    await mount(createElement(NavigationProgress));
    await start("/admin/news");
    await wait(200);
    expect(bar()).not.toBeNull();

    await wait(10_000);
    expect(bar()).toBeNull();
  });

  it("is decoration: hidden from assistive technology, out of the tab order and of the pointer's way", async () => {
    await mount(createElement(NavigationProgress));
    await start("/admin/news");
    await wait(200);

    expect(bar()!.getAttribute("aria-hidden")).toBe("true");
    expect(bar()!.tabIndex).toBe(-1);
    expect(bar()!.className).toContain("pointer-events-none");
    expect(bar()!.className).toContain("motion-reduce:transition-none");
  });

  it("keeps telling Sentry about every navigation", () => {
    onRouterTransitionStart("/admin/news", "push");

    expect(sentryStart).toHaveBeenCalledExactlyOnceWith("/admin/news", "push");
  });
});

function EditPage() {
  const { bind } = useControlledForm(async () => ({ success: true }), { title: "Hola" });

  return createElement(
    "form",
    null,
    createElement("input", bind("title")),
    createElement(GuardedLink, { href: "/admin/news" }, "Noticias"),
    createElement("a", { href: "/admin/faqs", onClick: (event) => event.defaultPrevented || started.link("/admin/faqs") }, "Preguntas"),
  );
}

describe("with the admin's unsaved-changes question", () => {
  it.each(["Noticias", "Preguntas"])("%s: no bar while it asks or after staying, and one after leaving", async (label) => {
    const host = await mount(createElement("div", null, createElement(NavigationProgress), createElement(UnsavedChangesProvider, null, createElement(EditPage))));
    const link = [...host.querySelectorAll("a")].find((entry) => entry.textContent === label)!;
    const answer = (text: string) => click([...document.querySelectorAll("button")].find((entry) => entry.textContent === text)!);

    await typeInto(host.querySelector("input")!, "Otro");
    await click(link);
    await wait(200);
    expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(bar()).toBeNull();

    await answer("Seguir editando");
    await wait(200);
    expect(bar()).toBeNull();

    await click(link);
    await answer("Salir sin guardar");
    await wait(200);
    expect(bar()).not.toBeNull();
  });
});
