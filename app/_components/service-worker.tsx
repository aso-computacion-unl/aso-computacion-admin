"use client";

import { useEffect } from "react";

// For its listener: the browser offers the install once per page load, and most pages do not show the button.
import "@/interface/pwa/install-offer";

/** Registers the worker behind the offline page, once the page has loaded. Production only: in dev it would get in the way. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    // Without it the site works the same, only without the offline page, so a refusal is not worth a report.
    const register = () => void navigator.serviceWorker.register("/sw.js").catch(() => undefined);

    if (document.readyState === "complete") {
      register();

      return;
    }

    window.addEventListener("load", register, { once: true });

    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
