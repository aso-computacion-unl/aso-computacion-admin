"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { Icon } from "@/components/icons";

import { useGuardedLeave } from "./unsaved-changes";
import { AfterSave } from "./use-controlled-form";

interface FormModalContext {
  /** The id of the title that names the dialog. */
  titleId: string;
  /** Back to the list, asking first over unsaved changes. */
  close: (returnTo: HTMLElement | null) => void;
}

const InFormModal = createContext<FormModalContext | null>(null);

const TABBABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

/**
 * A short form opened from its list (design/system.md «Page frame»): the intercepted route (`@modal/(.)new`,
 * `@modal/(.)[id]/edit`) renders the same page inside this dialog, over the list. The page's `FormLayout` sees it
 * and shows the title as the dialog's name, with a close button instead of the back link.
 *
 * Closing (the button, Escape, the backdrop) goes back in the history, to the list, asking first over unsaved changes;
 * a save by hand the server accepted closes it too, and the list underneath is already fresh (`revalidatePath`). A
 * create that redirects to its list closes it through the slot's empty `@modal/page.tsx`. Tab stays inside, and the
 * focus goes back to what opened it. Rendered in place, under the admin root, at a layer between the tab bar (z-40)
 * and the overlays it can open (publish preview z-50, the unsaved-changes question z-100).
 */
export function FormModal({ children }: { children: ReactNode }) {
  const router = useRouter();
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const leave = useGuardedLeave();
  // Strict Mode runs effects twice in development: one close goes back once.
  const closed = useRef(false);

  function back() {
    if (closed.current) return;
    closed.current = true;
    router.back();
  }

  const close = (returnTo: HTMLElement | null) => leave(back, returnTo);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;

    root.current?.focus();
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Keys of an overlay this form opened (publish preview, a question) are that overlay's, even through a portal.
    if (event.defaultPrevented || !root.current?.contains(event.target as Node)) return;

    if (event.key === "Escape") {
      event.preventDefault();
      close(root.current);

      return;
    }
    if (event.key !== "Tab") return;

    const items = Array.from(root.current.querySelectorAll<HTMLElement>(TABBABLE)).filter((item) => item.getClientRects().length > 0);
    const active = document.activeElement;

    if (event.shiftKey && (active === items[0] || active === root.current)) {
      event.preventDefault();
      items.at(-1)?.focus();
    } else if (!event.shiftKey && active === items.at(-1)) {
      event.preventDefault();
      items[0]?.focus();
    }
  }

  function handleBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) close(root.current);
  }

  return (
    <div data-area="admin" onClick={handleBackdrop} className="fixed inset-0 z-45 overflow-y-auto overscroll-contain bg-deep/60 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:flex md:flex-col md:py-6 md:pr-[max(1.5rem,env(safe-area-inset-right))] md:pl-[max(1.5rem,env(safe-area-inset-left))] lg:p-10">
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        // On a phone it is the whole screen: the save bar sits at its foot, the tab bar is under the dialog.
        // `my-auto` in the flex column centers a short form vertically; a tall one keeps its top and scrolls (auto margins never go negative).
        className="mx-auto min-h-full w-full max-w-6xl bg-muted p-4 pt-[max(1rem,env(safe-area-inset-top))] outline-none md:my-auto md:min-h-0 md:rounded-card md:p-6 [&_[data-slot=action-bar]]:bottom-0"
      >
        <InFormModal value={{ titleId, close }}>
          <AfterSave value={back}>{children}</AfterSave>
        </InFormModal>
      </div>
    </div>
  );
}

interface FormHeadProps {
  /** The page's own header (back link, h1), shown when the form is a page. */
  page: ReactNode;
  title: string;
  status: ReactNode;
  description?: ReactNode;
}

/** The head of a create/edit form: the page header on its own page, the dialog's title and close button in the modal. */
export function FormHead({ page, title, status, description }: FormHeadProps) {
  const modal = useContext(InFormModal);

  if (!modal) return page;

  return (
    <header data-slot="modal-header" className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4">
      <div className="min-w-0">
        <h2 id={modal.titleId} className="font-display text-2xl leading-[1.15] text-balance wrap-anywhere md:text-[2rem]">
          {title}
        </h2>
        {status ? <p className="mt-1.5 font-mono text-[0.8125rem] wrap-anywhere text-mist">{status}</p> : null}
        {description ? <p className="mt-3 max-w-[68ch] text-mist">{description}</p> : null}
      </div>
      <button
        type="button"
        aria-label="Cerrar"
        onClick={(event) => modal.close(event.currentTarget)}
        className="grid size-11 place-items-center rounded-full text-mist transition-colors hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
      >
        <Icon name="x" className="size-5" />
      </button>
    </header>
  );
}
