"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type FormEvent, type RefObject } from "react";

import type { ActionResult } from "@/interface/admin/action-result";
import { EXPECTED_VERSION_FIELD } from "@/interface/admin/expected-version";
import { fieldMessage } from "@/interface/admin/field-messages";
import { toFormData } from "@/interface/admin/form-fields";

type FormAction = (prevState: ActionResult | null, formData: FormData) => Promise<ActionResult>;
type StringKeys<V> = { [K in keyof V]: V[K] extends string ? K : never }[keyof V] & string;
type BooleanKeys<V> = { [K in keyof V]: V[K] extends boolean ? K : never }[keyof V] & string;

interface ControlledFormOptions<V> {
  /** The entity's own field texts where its limits differ from the shared ones: the same object its server actions use. */
  fieldMessages?: Record<string, string>;
  /** How the values travel; the default sends text as is and only checked boxes as `on`. */
  serialize?: (values: V) => FormData;
  /**
   * Saves an unpublished draft by itself once the typing stops. Only an edit page turns it on: a create page
   * would create a row, and a published item is never saved before "Sí, publicar". It runs only while both the
   * stored item and the form are drafts (`isPublished` false), through the same action as the button.
   */
  autosave?: boolean;
  /**
   * The version of the stored row the form was opened on (an edit page passes `updatedAt` as ISO). Every save, by
   * hand or autosave, sends it as `expectedVersion`, and a successful answer's `version` replaces it for the next
   * save; a later change of this option is ignored. The server refuses a save over a row someone else changed since
   * (registrations-followups-2 S1). Without it, nothing is sent.
   */
  version?: string;
}

/** Quiet time after the last keystroke before a draft is saved. */
export const AUTOSAVE_DELAY_MS = 1800;
const AUTOSAVE_FAILED_MESSAGE = "No se pudo guardar. Usa el botón.";

/** What the save status shows: nothing for a form that does not autosave, nothing while a save is only waiting for the typing to stop. */
export interface AutosaveStatus {
  enabled: boolean;
  phase: "idle" | "saving" | "saved" | "failed";
  /** With `failed`: the line to show. */
  message?: string;
}

type AutosaveOutcome = { phase: "idle" | "saving" | "saved" } | { phase: "failed"; message: string; values: object };

const isDraft = (values: object) => (values as { isPublished?: unknown }).isPublished === false;

const NOT_CHECKED_HERE = new Set(["checkbox", "radio", "hidden", "file", "button", "submit", "reset", "image"]);

/**
 * Asks the browser which fields of a form break their own constraints (`required`, `type="url"` and so on)
 * and answers with the same Spanish text the server uses for each field. A field of only spaces counts as
 * empty, as it does on the server. This is what lets a form show every invalid field at once: the domain
 * rules behind the server stop at the first one they find.
 */
export function collectFieldErrors(form: HTMLFormElement, fieldMessages?: Record<string, string>): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const element of Array.from(form.elements)) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)) continue;
    if (!element.name || element.name in errors || !element.willValidate) continue;
    if (element instanceof HTMLInputElement && NOT_CHECKED_HERE.has(element.type)) continue;

    if ((element.required && element.value.trim() === "") || !element.validity.valid) {
      errors[element.name] = fieldMessage(element.name, fieldMessages);
    }
  }

  return errors;
}

const FOCUSABLE = "input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)";

/** After a failed submit, moves the focus to the first invalid field of the form, in page order. */
export function useFocusFirstInvalid(result: ActionResult | null, formRef: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const failed = Object.keys(result?.fieldErrors ?? {}).some((name) => name !== "form");

    if (!failed) return;

    for (const field of formRef.current?.querySelectorAll<HTMLElement>('[aria-invalid="true"]') ?? []) {
      // A group (a radio fieldset) cannot take the focus: its checked option does, else its first enabled control.
      const target = field.matches(FOCUSABLE) ? field : (field.querySelector<HTMLElement>("input:checked:not(:disabled)") ?? field.querySelector<HTMLElement>(FOCUSABLE) ?? field);

      target.focus();
      if (document.activeElement === target) return;
    }
  }, [result, formRef]);
}

// Which forms on the page hold changes that were never saved, each with whether an autosave of them is on its way.
// The shared "leave without saving?" dialog (unsaved-changes.tsx) reads it before any link or the sign-out leaves.
const unsavedForms = new Map<symbol, { saving: boolean }>();
const unsavedListeners = new Set<() => void>();

function announceUnsavedChange() {
  for (const listener of unsavedListeners) listener();
}

/**
 * - `clean`: no form holds unsaved changes.
 * - `saving`: every form that does is being saved by its autosave right now, so leaving loses nothing.
 * - `unsaved`: some form holds changes nobody is saving: a guarded link asks first.
 */
export type UnsavedState = "clean" | "saving" | "unsaved";

function unsavedState(): UnsavedState {
  if (unsavedForms.size === 0) return "clean";

  return [...unsavedForms.values()].some((form) => !form.saving) ? "unsaved" : "saving";
}

/**
 * While `dirty`, the browser asks before the tab closes or reloads (even while `saving`: closing the tab could cut the
 * request short), and the form counts for `useUnsavedState`. While the state is `unsaved`, every way out inside the
 * admin opens the shared dialog (unsaved-changes.tsx): the `GuardedLink`s of the shell, the sign-out, and any other
 * same-site link (the top bar's logo, the links of a page's content). `saving` is an autosave request on its way, which
 * ends in the server even after the page changes. The browser's own Back and Forward buttons are not caught: the App
 * Router has no event to stop them.
 */
export function useUnsavedChangesGuard(dirty: boolean, saving = false) {
  const [form] = useState(() => Symbol("unsaved form"));

  useEffect(() => {
    if (!dirty) return;

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", warn);

    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;

    unsavedForms.set(form, { saving });
    announceUnsavedChange();

    return () => {
      unsavedForms.delete(form);
      announceUnsavedChange();
    };
  }, [dirty, saving, form]);
}

export function useUnsavedState(): UnsavedState {
  return useSyncExternalStore(
    (listener) => {
      unsavedListeners.add(listener);

      return () => unsavedListeners.delete(listener);
    },
    unsavedState,
    () => "clean",
  );
}

/** True while leaving would lose changes: some form holds edits that no autosave is storing right now. */
export function useHasUnsavedChanges(): boolean {
  return useUnsavedState() === "unsaved";
}

/** What follows a save by hand the server accepted, when something frames the form: the form modal closes. */
export const AfterSave = createContext<(() => void) | null>(null);

const differs = <V extends object>(a: V, b: V) => (Object.keys(a) as (keyof V)[]).some((key) => a[key] !== b[key]);

/**
 * Keeps the form values in state and submits them by hand through
 * `startTransition`, never through `<form action>`: React 19 empties
 * uncontrolled fields after a form action settles, which would wipe what the
 * owner typed when a save fails.
 *
 * Before it submits, it checks the browser's own constraints and, when some fail, shows all of them at once
 * without a round trip. `state` is the outcome to show: that check's, else the server's.
 */
export function useControlledForm<V extends { [K in keyof V]: string | boolean }>(action: FormAction, initialValues: V, options: ControlledFormOptions<V> = {}) {
  const [values, setValues] = useState<V>(initialValues);
  // The stored version the next save names: the one the form was opened on, then the one each successful save returned.
  const version = useRef(options.version);
  // Only a form with a version wraps the action, so the others send and answer exactly as before.
  const send: FormAction =
    options.version === undefined
      ? action
      : async (previous, formData) => {
          const result = await action(previous, formData);

          if (result.success && result.version) version.current = result.version;

          return result;
        };
  const [serverState, formAction, sending] = useActionState(send, null);
  // The browser check's outcome lasts until the server answers a later submit, which replaces it.
  const [clientCheck, setClientCheck] = useState<{ result: ActionResult; over: ActionResult | null } | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  // What the server last stored, to tell a form with unsaved changes from one the owner only opened.
  const [stored, setStored] = useState(initialValues);
  const [submitted, setSubmitted] = useState(initialValues);
  const [answered, setAnswered] = useState(serverState);
  const state = clientCheck && clientCheck.over === serverState ? clientCheck.result : serverState;

  const dirty = differs(values, stored);
  const [outcome, setOutcome] = useState<AutosaveOutcome>({ phase: "idle" });
  // Bumped by every save by hand: an autosave that was already out then finds a newer save was made and leaves `stored` alone.
  const saves = useRef(0);
  const autosaving = options.autosave === true && isDraft(stored) && isDraft(values);
  // An autosave request is out, whatever its answer will do to `stored`. A save by hand asked for meanwhile waits in `queued`
  // (the ref is what the request's end reads, so it never misses a save asked for just before it).
  const [autosaveOut, setAutosaveOut] = useState(false);
  const [queued, setQueued] = useState(false);
  const queuedRef = useRef(false);
  // A save by hand is on its way (waiting for the autosave, or sent): the button is busy and nothing else is sent or autosaved.
  const isPending = sending || queued;

  useFocusFirstInvalid(state, formRef);
  useUnsavedChangesGuard(dirty, autosaveOut);

  const afterSave = useContext(AfterSave);

  // Only a save by hand: an autosave answers through `saveDraft`, never through `serverState`.
  useEffect(() => {
    if (serverState?.success) afterSave?.();
  }, [serverState, afterSave]);

  // A save the server accepted makes what was submitted the stored text.
  if (answered !== serverState) {
    setAnswered(serverState);
    if (serverState?.success) setStored(submitted);
  }

  // Sent from the end of the autosave request, so it holds what the form has by then, not what it had when the button was pressed.
  const sendQueued = useEffectEvent(() => {
    if (!queuedRef.current) return;

    queuedRef.current = false;
    setQueued(false);
    dispatch(values);
  });

  // One request at a time: while one is out, or the button's save is, nothing is scheduled; when it ends, the effect
  // runs again and schedules whatever was typed meanwhile. A failed save is not retried until the owner edits again.
  const saveDraft = useEffectEvent(async (snapshot: V) => {
    const form = formRef.current;

    // Nothing is shown for a form that is not valid yet: it simply is not saved.
    if (!form || Object.keys(collectFieldErrors(form, options.fieldMessages)).length > 0) return;

    const ticket = saves.current;
    let result: ActionResult;

    setOutcome({ phase: "saving" });
    setAutosaveOut(true);
    try {
      result = await send(null, serialize(snapshot));
    } catch {
      result = { error: AUTOSAVE_FAILED_MESSAGE };
    }

    // A save by hand since this request went out makes its answer stale: `stored` and the fields are left alone.
    if (ticket === saves.current) {
      if (result.success) {
        setStored(snapshot);
        setOutcome({ phase: "saved" });
      } else {
        setOutcome({ phase: "failed", message: result.error ?? AUTOSAVE_FAILED_MESSAGE, values: snapshot });
      }
    }

    // Answered or failed, the request is over: a save by hand that waited for it goes now.
    setAutosaveOut(false);
    sendQueued();
  });

  const waiting = autosaving && dirty && !autosaveOut && !isPending && !(outcome.phase === "failed" && outcome.values === values);

  useEffect(() => {
    if (!waiting) return;

    const timer = setTimeout(() => void saveDraft(values), AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [waiting, values]);

  // What was saved or refused says nothing about text typed since.
  const stale = (outcome.phase === "saved" && dirty) || (outcome.phase === "failed" && outcome.values !== values);
  const autosaveStatus: AutosaveStatus = {
    enabled: options.autosave === true,
    phase: stale ? "idle" : outcome.phase,
    message: outcome.phase === "failed" ? outcome.message : undefined,
  };

  function bind<K extends StringKeys<V>>(key: K) {
    return {
      name: key,
      value: values[key] as string,
      onChange: (event: { target: { value: string } }) =>
        setValues((previous) => ({ ...previous, [key]: event.target.value })),
    };
  }

  function toggle<K extends BooleanKeys<V>>(key: K) {
    return {
      name: key,
      checked: values[key] as boolean,
      onChange: () => setValues((previous) => ({ ...previous, [key]: !previous[key] })),
    };
  }

  /** Runs the browser check and shows every field that fails; true when all pass. Nothing is sent. */
  function review(event: FormEvent<HTMLFormElement>): boolean {
    event.preventDefault();
    if (isPending) return false;

    formRef.current = event.currentTarget;

    const fieldErrors = collectFieldErrors(event.currentTarget, options.fieldMessages);
    const invalid = Object.keys(fieldErrors).length > 0;

    // Passing the check clears what the last submit left on screen while this one is on its way.
    setClientCheck({ result: invalid ? { fieldErrors } : {}, over: serverState });

    return !invalid;
  }

  /** The values as they travel, with the version this save is based on when the form has one. */
  function serialize(current: V): FormData {
    const formData = (options.serialize ?? toFormData)(current);

    if (version.current !== undefined) formData.set(EXPECTED_VERSION_FIELD, version.current);

    return formData;
  }

  function dispatch(current: V) {
    setSubmitted(current);
    startTransition(() => formAction(serialize(current)));
  }

  /**
   * Sends the current values as they are: the caller has already passed `review`. While an autosave request is
   * out it waits for it to settle first, so the server never gets the older draft after this save (it would
   * unpublish what was just published). A second call while it waits changes nothing. `change` is what the button
   * itself decides («Publicar ahora», «Guardar sin publicar»): it goes in the form and in what is sent.
   */
  function submit(change?: Partial<V>) {
    if (isPending) return;

    const current = { ...values, ...change };

    if (change) setValues(current);

    // The ticket makes the autosave's answer, when it comes, leave `stored` and the fields alone.
    saves.current += 1;
    setOutcome({ phase: "idle" });
    if (autosaveOut) {
      queuedRef.current = true;
      setQueued(true);
    } else {
      dispatch(current);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (review(event)) submit();
  }

  /** Back to the initial values, e.g. after a form that adds one more row saved. */
  function reset() {
    setValues(initialValues);
    setStored(initialValues);
  }

  return { values, stored, bind, toggle, handleSubmit, review, submit, reset, setValues, state, isPending, errors: state?.fieldErrors ?? {}, formRef, autosaveStatus };
}
