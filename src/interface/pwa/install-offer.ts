/** Chromium's event; it is not in TypeScript's DOM types because no other engine has it. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

/** How this browser can install the app: its own dialog, the steps by hand (iPhone and iPad), or not at all. */
export type InstallOffer = "dialog" | "steps" | null;

let pending: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function setPending(event: BeforeInstallPromptEvent | null): void {
  pending = event;
  for (const listener of listeners) listener();
}

// Listens from the moment the module loads and not from an effect: the browser sends the event once per page load,
// maybe before React hydrates, and the offer must outlive a move between pages.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    setPending(event as BeforeInstallPromptEvent);
  });
  window.addEventListener("appinstalled", () => setPending(null));
}

function isInstalled(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

function isAppleTouchSafari(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  // An iPad calls itself a Mac, but no Mac has a touch screen.
  const appleTouch = /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && maxTouchPoints > 1);

  // The other iOS browsers also say "Safari", with their own mark; a browser inside another app does not say it.
  return appleTouch && userAgent.includes("Safari/") && !/CriOS|FxiOS|EdgiOS|OPT\/|GSA\//.test(userAgent);
}

export function installOffer(): InstallOffer {
  if (isInstalled()) return null;
  if (pending) return "dialog";

  return isAppleTouchSafari() ? "steps" : null;
}

export function onInstallOfferChange(listener: () => void): () => void {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

/** Opens the browser's dialog. An event works only once; if the person declines, the browser may send another. */
export function openInstallDialog(): void {
  void pending?.prompt();
  setPending(null);
}
