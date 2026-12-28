"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import type { ActionResult } from "@/interface/admin/action-result";

import { changeText, diffFields, type PublishField } from "./publish-diff";

export const PUBLISHED_MESSAGE = "Publicado. Se verá en la página en un minuto.";

/** The props every publishable editor form takes (the event form types its own action). */
export interface PublishFormProps<Values, Action = (prevState: ActionResult | null, formData: FormData) => Promise<ActionResult>> {
  action: Action;
  submitLabel: string;
  initialValues?: Values;
  /** An edit page of a draft: it saves by itself once the typing stops (never on a create page). */
  autosave?: boolean;
}

/** A publishable form's submit: «Guardando…» while saving, «Publicar» for a published item (it opens the preview), else the form's own label. */
export function PublishSubmitButton({ isPending, publishing, label, className }: { isPending: boolean; publishing: boolean; label: string; className?: string }) {
  return (
    <Button type="submit" busy={isPending} aria-disabled={isPending || undefined} className={className}>
      {isPending ? "Guardando…" : publishing ? "Publicar" : label}
    </Button>
  );
}

type Flow = { step: "closed" } | { step: "asking"; opener: HTMLElement | null } | { step: "sending"; opener: HTMLElement | null; from: ActionResult | null };

interface PublishFlowForm {
  state: ActionResult | null;
  /** The form's `review` and `submit` (see `useControlledForm`): check the fields without sending, then send. */
  review: (event: FormEvent<HTMLFormElement>) => boolean;
  submit: () => void;
}

/**
 * "Publicar" does not send the form: it checks the fields and, when they pass, asks with the preview.
 * "Sí, publicar" sends it as any save does. The server's answer closes the preview: a refusal's errors are
 * then in the form, in sight.
 */
export function usePublishFlow({ state, review, submit }: PublishFlowForm) {
  const [flow, setFlow] = useState<Flow>({ step: "closed" });

  if (flow.step === "sending" && state !== flow.from) setFlow({ step: "closed" });

  return {
    open: flow.step !== "closed",
    /** The form's `onSubmit` while the item is or will be published. */
    ask(event: FormEvent<HTMLFormElement>) {
      const opener = (event.nativeEvent as SubmitEvent).submitter ?? (document.activeElement as HTMLElement | null);

      if (review(event)) setFlow({ step: "asking", opener });
    },
    /** What `PublishPreview` takes besides the item. */
    dialog: {
      sending: flow.step === "sending",
      returnTo: flow.step === "closed" ? null : flow.opener,
      onKeepEditing: () => setFlow({ step: "closed" }),
      onConfirm() {
        if (flow.step !== "asking") return;

        submit();
        setFlow({ step: "sending", opener: flow.opener, from: state });
      },
    },
  };
}

/** A value that changes on the site: highlighted, with a word as well so the colour is not the only cue. */
export function Changed({ on, children }: { on: boolean; children: ReactNode }) {
  if (!on) return children;

  return (
    <>
      <mark className="rounded-md bg-wash px-1 text-inherit underline decoration-blue decoration-2 decoration-dotted underline-offset-4">{children}</mark>
      <span className="ad-chip ml-2 align-middle text-[0.8125rem]! tracking-normal">Cambió</span>
    </>
  );
}

/** The part of the page the item is in. */
export function SiteSection({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-muted-foreground">{children}</p>;
}

const TABBABLE = 'button:not(:disabled), input[type="radio"]:checked';
const VERSIONS = [
  { value: "before", label: "Antes" },
  { value: "after", label: "Después" },
] as const;

interface PublishPreviewProps<V> {
  /** The stored row, or null when the item is not on the site yet. */
  before: V | null;
  /** The form as it is now. */
  after: V;
  fields: readonly PublishField<V>[];
  /** The item as the landing shows it; `changed` holds the names of the fields to highlight. */
  render: (values: V, changed: ReadonlySet<string>, before: V | null) => ReactNode;
  sending: boolean;
  returnTo: HTMLElement | null;
  onKeepEditing: () => void;
  onConfirm: () => void;
}

/**
 * Full-screen dialog with how the item looks on the landing, before and after this save. It traps the
 * focus, closes with Escape and gives the focus back to the button that opened it. The bottom bar stays in
 * reach on a phone. It sits in `body` so no ancestor's containment or stacking can cut it short.
 */
export function PublishPreview<V extends { [K in keyof V]: string | boolean }>({ before, after, fields, render, sending, returnTo, onKeepEditing, onConfirm }: PublishPreviewProps<V>) {
  const titleId = useId();
  const changesId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<"before" | "after">("after");
  const [opener] = useState(returnTo);
  const changes = before ? diffFields(before, after, fields) : [];
  const changed = new Set(shown === "after" ? changes.map((change) => change.name) : []);
  const status = before === null ? "Nuevo en la página" : changes.length === 0 ? "Sin cambios" : `${changes.length} ${changes.length === 1 ? "cambio" : "cambios"}`;

  useEffect(() => {
    const overflow = document.body.style.overflow;

    root.current?.focus();
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, [opener]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!sending) onKeepEditing();

      return;
    }
    if (event.key !== "Tab") return;

    const items = Array.from(root.current?.querySelectorAll<HTMLElement>(TABBABLE) ?? []);
    const active = document.activeElement;

    if (event.shiftKey && (active === items[0] || active === root.current)) {
      event.preventDefault();
      items.at(-1)?.focus();
    } else if (!event.shiftKey && active === items.at(-1)) {
      event.preventDefault();
      items[0]?.focus();
    }
  }

  return createPortal(
    <div ref={root} data-area="admin" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onKeyDown={handleKeyDown} className="fixed inset-0 z-50 flex flex-col bg-wash pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] outline-none">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-paper px-4 py-3 md:px-8">
        <h2 id={titleId} className="font-display text-[clamp(1.5rem,2.3vw,2.25rem)] leading-tight">
          Así queda
        </h2>
        <Segmented legend={<span className="sr-only">Versión de la página</span>} name="preview-version" value={shown} options={VERSIONS} onChange={(value) => setShown(value as "before" | "after")} className="w-full md:w-80" />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
        <div className="mx-auto grid max-w-4xl gap-6">
          <p role="status" className="sr-only">
            {shown === "after" ? "Mostrando Después: así queda la página." : "Mostrando Antes: así está la página ahora."}
          </p>
          <div data-slot="publish-site" className="ad-sheet md:p-8">
              {shown === "before" && before === null ? (
                <p className="text-muted-foreground">Todavía no está en la página.</p>
              ) : (
                render(shown === "before" ? before! : after, changed, before)
              )}
          </div>
          {before !== null && changes.length > 0 ? (
            <section data-slot="publish-changes" aria-labelledby={changesId} className="ad-sheet grid gap-3">
              <h3 id={changesId} className="text-[1.3125rem] font-semibold tracking-[-0.02em]">
                Qué cambia
              </h3>
              <ul className="grid gap-1.5">
                {changes.map((change) => (
                  <li key={change.name} className="rounded-2xl bg-pale px-4 py-2.5 wrap-anywhere">
                    {changeText(change)}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
      <div className="grid gap-3 bg-paper px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:flex md:items-center md:px-8">
        <p className="font-semibold">{status}</p>
        <div className="grid grid-cols-2 gap-2.5 md:ml-auto md:flex">
          <Button variant="line" aria-disabled={sending || undefined} onClick={() => (sending ? undefined : onKeepEditing())}>
            Seguir editando
          </Button>
          <Button busy={sending} aria-disabled={sending || undefined} onClick={() => (sending ? undefined : onConfirm())}>
            Sí, publicar
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
