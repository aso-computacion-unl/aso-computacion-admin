"use client";

import { useEffect } from "react";

/** The bottom bar's «Buscar», which stands in for the list's field where that is hidden. */
export const SEARCH_TAB_ID = "abrir-busqueda";

/** «/» puts the caret in the search field; the hint shows only where there is likely a keyboard. */
export function ForumSearchShortcut({ fieldId }: { fieldId: string }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Shift is allowed: on a Spanish keyboard «/» is Shift+7.
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;

      event.preventDefault();
      const field = document.getElementById(fieldId);
      field?.focus();
      // A hidden field does not take the focus.
      if (document.activeElement !== field) document.getElementById(SEARCH_TAB_ID)?.click();
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [fieldId]);

  // Out of the way of the text and of the browser's own clear button once the field is in use.
  return (
    <kbd
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 right-2.5 hidden size-6 -translate-y-1/2 place-items-center border border-border font-mono text-xs text-mist peer-focus:hidden peer-[:not(:placeholder-shown)]:hidden pointer-fine:grid"
    >
      /
    </kbd>
  );
}
