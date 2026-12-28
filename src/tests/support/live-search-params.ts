import { act, useSyncExternalStore } from "react";

const CHANGED = "test:address-changed";

const subscribe = (listener: () => void) => {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("popstate", listener);

  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("popstate", listener);
  };
};

/** Next's `useSearchParams` for jsdom: it follows `window.history`, as the App Router's does. Needs `followHistory()`. */
export const useLiveSearchParams = () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search));

/** Makes `pushState` and `replaceState` tell the hook, the way the App Router patches them. */
export function followHistory(): void {
  for (const method of ["pushState", "replaceState"] as const) {
    const original = window.history[method].bind(window.history);

    window.history[method] = (...args) => {
      original(...args);
      window.dispatchEvent(new Event(CHANGED));
    };
  }
}

/** The browser's Back button. */
export const goBack = () =>
  act(async () => {
    const arrived = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));

    window.history.back();
    await arrived;
  });
