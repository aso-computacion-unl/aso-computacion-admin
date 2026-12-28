"use client";

import { useEffect, useId, useState, type ReactNode } from "react";

import { Icon } from "@/components/icons";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/interface/admin/action-result";

import { useToast } from "./toast";
import { GuardedLink } from "./unsaved-changes";
import type { AutosaveStatus } from "./use-controlled-form";

const SAVED_MESSAGE = "Cambios guardados.";

interface FieldProps {
  label: string;
  hint?: string;
  /**
   * Help behind a small "?" next to the label: it is not on the page until asked for. The "?" is called "Ayuda"
   * and described by the label, never named after it: a second control whose name carries the label's text
   * would make the field ambiguous (`getByLabel`, voice control).
   */
  help?: string;
  /** The text typed and its limit; the count shows only near the limit. */
  count?: { length: number; max: number };
  error?: string;
  /** Grid span classes, e.g. `@xl:col-span-2` (container query of the enclosing Panel). */
  className?: string;
  children: (control: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
}

/**
 * A message in the error style. It is an alert unless `announce={false}`: a field's own error is read with
 * its field (`aria-describedby`) and the whole failure is announced once by the form's summary
 * (`FormFailure`), so a form with several invalid fields does not read them all out at once.
 */
export function FieldError({ id, announce = true, children }: { id?: string; announce?: boolean; children: ReactNode }) {
  return (
    <small id={id} role={announce ? "alert" : undefined} className="flex items-start gap-1.5 text-[0.9375rem] leading-[1.35] font-semibold text-danger">
      <Icon name="alert" className="mt-px size-3.5" />
      {children}
    </small>
  );
}

/** A count of characters stays out of sight until it is 80% of the limit. */
const COUNT_FROM = 0.8;

/** Label, control, hint and error wired together with ids so screen readers read them as one field. */
export function Field({ label, hint, help, count, error, className, children }: FieldProps) {
  const id = useId();
  const [helpOpen, setHelpOpen] = useState(false);
  const describedBy = [hint && `${id}-hint`, helpOpen && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const showCount = count !== undefined && count.length >= count.max * COUNT_FROM;

  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
      {help || count ? (
        <div className="flex min-h-6 items-center gap-2">
          <Label id={`${id}-label`} htmlFor={id}>{label}</Label>
          {help ? (
            <button
              type="button"
              aria-label="Ayuda"
              aria-describedby={`${id}-label`}
              aria-expanded={helpOpen}
              aria-controls={`${id}-help`}
              onClick={() => setHelpOpen((open) => !open)}
              // On a touch screen the hit area grows to 40px without moving the row: mostly upwards, where the gap is, so it stops short of the control below.
              className="relative grid size-6 place-items-center rounded-full border border-input text-xs leading-none font-bold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-expanded:bg-muted aria-expanded:text-foreground pointer-coarse:after:absolute pointer-coarse:after:-inset-x-2.25 pointer-coarse:after:-top-3 pointer-coarse:after:-bottom-1.5"
            >
              ?
            </button>
          ) : null}
          {showCount ? <span className="ml-auto text-[0.9375rem] text-muted-foreground tabular-nums">{count.length} / {count.max}</span> : null}
        </div>
      ) : (
        <Label htmlFor={id} className="flex min-h-6 items-center">
          {label}
        </Label>
      )}
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {help ? (
        <p id={`${id}-help`} hidden={!helpOpen} className="max-w-[68ch] text-[0.9375rem] leading-[1.4] text-muted-foreground">
          {help}
        </p>
      ) : null}
      {hint ? (
        <small id={`${id}-hint`} className="max-w-[68ch] text-[0.9375rem] leading-[1.4] text-muted-foreground">
          {hint}
        </small>
      ) : null}
      {error ? (
        <FieldError id={`${id}-error`} announce={false}>
          {error}
        </FieldError>
      ) : null}
    </div>
  );
}

/** A titled group of fields. */
export function FormSection({ legend, children, className }: { legend: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className="min-w-0 border-0 p-0 [&+&]:mt-8">
      <legend className="mb-4 text-[1.3125rem] font-semibold tracking-[-0.02em]">{legend}</legend>
      <div className={cn("grid gap-x-4 gap-y-5 @xl:grid-cols-2", className)}>{children}</div>
    </fieldset>
  );
}

const reviewMessage = (count: number) => `Revisa ${count} ${count === 1 ? "campo" : "campos"}.`;

/**
 * The failure of a save as one announcement: the general error, a form-level error, and how many fields to
 * review. The field errors themselves sit next to their fields and are not alerts, so the screen reader hears
 * this line once, then the first invalid field when the focus moves to it.
 */
export function FormFailure({ state }: { state: ActionResult | null }) {
  const fieldCount = Object.keys(state?.fieldErrors ?? {}).filter((name) => name !== "form").length;
  const message = [state?.error ?? state?.fieldErrors?.form, fieldCount > 0 ? reviewMessage(fieldCount) : undefined].filter(Boolean).join(" ");

  return message ? <FieldError>{message}</FieldError> : null;
}

/**
 * Whole-form outcome: the failure summary (`FormFailure`) or the saved notice.
 * A save also shows a toast, which is easier to notice than the line next to the button; the toast
 * is the one screen readers announce, so the line is not a live region too. Pass `toast={false}`
 * when the form already confirms the save its own way, and `savedMessage` for a save that says more (publishing).
 * An edit page of a draft passes `autosave` too: its quiet status ("Guardando…", "Guardado") replaces the saved
 * notice once the draft saves by itself, and it never toasts.
 */
export function FormFeedback({ state, toast = true, savedMessage = SAVED_MESSAGE, autosave }: { state: ActionResult | null; toast?: boolean; savedMessage?: string; autosave?: AutosaveStatus }) {
  const { notify } = useToast();

  // Each submit hands back a new result object, so saving the same form twice toasts twice.
  useEffect(() => {
    if (toast && state?.success) notify(savedMessage);
  }, [state, toast, savedMessage, notify]);

  return (
    <div data-slot="form-feedback" className="min-w-0 text-sm">
      <FormFailure state={state} />
      {state?.success && (autosave?.phase ?? "idle") === "idle" ? (
        <p className="flex items-center gap-2 font-semibold text-success">
          <Icon name="check" className="size-4 stroke-[2.25]" />
          {savedMessage}
        </p>
      ) : null}
      {autosave?.enabled ? <AutosaveLine autosave={autosave} /> : null}
    </div>
  );
}

const AUTOSAVE_TEXT = { idle: "", saving: "Guardando…", saved: "Guardado", failed: "" } as const;

/** The quiet status of a draft that saves by itself. It is always in the page, so a screen reader hears it change. */
function AutosaveLine({ autosave }: { autosave: AutosaveStatus }) {
  const text = autosave.phase === "failed" ? autosave.message : AUTOSAVE_TEXT[autosave.phase];

  return (
    <p data-slot="autosave-status" role="status" className={cn("flex min-h-5 items-center gap-2 text-[0.9375rem]", autosave.phase === "failed" ? "font-semibold text-danger" : "text-muted-foreground")}>
      {text ? <span aria-hidden="true" className={cn("size-2 rounded-full", autosave.phase === "saved" ? "bg-success" : "bg-muted-foreground")} /> : null}
      {text}
    </p>
  );
}

/**
 * The save bar stays at the bottom of the screen (above the tab bar on a phone) so the
 * button is always one tap away, however long the form is. On a phone held sideways it would
 * cover a third of the screen, so there it waits at the end of the form.
 */
export function ActionBar({ status, className, children }: { status: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div data-slot="action-bar" className={cn("sticky bottom-[calc(var(--tab-bar-space)+env(safe-area-inset-bottom))] z-5 phone-landscape:static -mx-4.5 mt-4 grid gap-3 rounded-b-card bg-paper px-4.5 py-3 md:-mx-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-6 md:px-6 lg:bottom-0 lg:-mb-6 lg:pb-6", className)}>
      {status}
      <div className="flex flex-wrap justify-end gap-2 [&>*]:flex-1 md:[&>*]:flex-none">{children}</div>
    </div>
  );
}

/**
 * The "back" link of a page header. With unsaved changes in a form on the page it asks first, through the admin's
 * one shared dialog (`GuardedLink`): the safe choice ("Seguir editando") has the focus and gives it back to the link.
 */
export function GuardedBackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <GuardedLink
      href={href}
      className="-ml-1 inline-flex min-h-11 items-center gap-2 rounded-full px-1 font-semibold text-link hover:text-blue-deep hover:underline hover:underline-offset-4"
    >
      <Icon name="left" className="size-4" />
      {children}
    </GuardedLink>
  );
}
