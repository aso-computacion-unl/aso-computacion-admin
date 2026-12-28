"use client";

import { useEffect } from "react";

/** «/» puts the caret in the search field of the list. */
export function ForumSearchShortcut({ fieldId }: { fieldId: string }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Shift is allowed: on a Spanish keyboard «/» is Shift+7.
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;

      event.preventDefault();
      document.getElementById(fieldId)?.focus();
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [fieldId]);

  return null;
}
