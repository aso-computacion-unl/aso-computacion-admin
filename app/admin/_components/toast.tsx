"use client";

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { dismissToast, pushToast, type Toast, type ToastAction } from "@/interface/admin/toasts";

import { IDENTITY_MENU_OPEN_ATTRIBUTE } from "../../_components/identity-chip";

const DISMISS_AFTER_MS = 5000;
/** With something to press there is more to read, and to reach. */
const DISMISS_ACTION_AFTER_MS = 7000;

interface ToastApi {
  /**
   * Shows a short success message; it disappears on its own. Errors stay inline where they happened.
   * An `action` adds a button (e.g. "Deshacer") that runs once and closes the toast.
   */
  notify: (message: string, action?: ToastAction) => void;
}

// Outside a provider (an isolated render) the call does nothing instead of throwing.
const ToastContext = createContext<ToastApi>({ notify: () => undefined });

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

function subscribeToIdentityMenu(onChange: () => void) {
  const observer = new MutationObserver(onChange);

  observer.observe(document.documentElement, { attributes: true, attributeFilter: [IDENTITY_MENU_OPEN_ATTRIBUTE] });

  return () => observer.disconnect();
}

/** The open identity menu can cover a toast, so the toasts wait while it is open. */
function useIdentityMenuOpen(): boolean {
  return useSyncExternalStore(
    subscribeToIdentityMenu,
    () => document.documentElement.hasAttribute(IDENTITY_MENU_OPEN_ATTRIBUTE),
    () => false,
  );
}

function ToastItem({ toast, undoable, onDismiss }: { toast: Toast; /** Its button answers to Ctrl+Z. */ undoable: boolean; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const [acted, setActed] = useState(false);

  const menuOpen = useIdentityMenuOpen();
  const remaining = useRef(toast.action ? DISMISS_ACTION_AFTER_MS : DISMISS_AFTER_MS);

  // Hovering or focusing a toast, or opening the identity menu over it, stops its clock; it resumes with the time left.
  useEffect(() => {
    if (paused || menuOpen) return;

    const startedAt = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);

    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt));
    };
  }, [paused, menuOpen, toast.id, onDismiss]);

  function act() {
    if (acted) return;

    setActed(true);
    toast.action?.onAction();
    onDismiss(toast.id);
  }

  // The toasts are the last thing in the page, too far to tab to in time: Ctrl+Z presses the button of the newest one.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!undoable || event.defaultPrevented || event.key.toLowerCase() !== "z" || !(event.ctrlKey || event.metaKey) || event.shiftKey) return;
    if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]")) return;

    event.preventDefault();
    act();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);

    document.addEventListener("keydown", listener);

    return () => document.removeEventListener("keydown", listener);
  }, []);

  return (
    <li
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex items-center min-h-13 gap-3 rounded-[1.75rem] bg-ink py-1 pr-1.5 pl-5 font-semibold text-paper shadow-[0_0.75rem_2.25rem_color-mix(in_srgb,var(--color-ink)_28%,transparent)] [&_:focus-visible]:outline-paper [&_:focus-visible]:-outline-offset-3"
    >
      <Icon name="check" className="size-4 shrink-0 stroke-[2.25] text-bracket" />
      <span className="min-w-0 flex-1 wrap-anywhere">{toast.message}</span>
      {toast.action ? (
        <Button
          variant="quiet"
          size="sm"
          className="px-3 text-paper underline underline-offset-4 hover:bg-paper/15 hover:text-paper"
          disabled={acted}
          aria-keyshortcuts={undoable ? "Control+Z" : undefined}
          title={undoable ? "Ctrl+Z" : undefined}
          onClick={act}
        >
          {toast.action.label}
        </Button>
      ) : null}
      <Button variant="quiet" size="icon-sm" onClick={() => onDismiss(toast.id)} className="text-paper hover:bg-paper/15 hover:text-paper">
        <Icon name="x" className="size-4" />
        <span className="sr-only">Cerrar aviso</span>
      </Button>
    </li>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const notify = useCallback((message: string, action?: ToastAction) => {
    nextId.current += 1;
    const toast: Toast = { id: nextId.current, message, ...(action && { action }) };

    setToasts((previous) => pushToast(previous, toast));
  }, []);
  const dismiss = useCallback((id: number) => setToasts((previous) => dismissToast(previous, id)), []);
  const api = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* The live region is always mounted, so a message added to it is announced. It stands over the save bar and the tab bar. */}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tab-bar-space)+1rem+env(safe-area-inset-bottom))] z-50 grid justify-items-center px-4 in-[html:has([data-slot=action-bar])]:max-lg:bottom-[calc(var(--tab-bar-space)+7rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:pl-62">
        <ul className="grid max-w-full gap-2">
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} undoable={toast.id === toasts.findLast(({ action }) => action)?.id} onDismiss={dismiss} />
          ))}
        </ul>
      </div>
    </ToastContext.Provider>
  );
}
