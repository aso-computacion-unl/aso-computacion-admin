"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, type FormEvent, type ReactNode, type RefObject } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SwitchField } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/interface/admin/action-result";
import { formatEventDate } from "@/interface/admin/events/event-timeline";
import {
  EMPTY_EVENT_FORM_VALUES,
  formValuesToFormData,
  type EventFormValues,
} from "@/interface/admin/events/event-form-values";
import { cn } from "@/lib/utils";

import { RegistrationSettingsFields } from "../../registrations/_components/registration-fields";
import { EditorGroup, EditorSplit, SPAN } from "../../_components/editor-split";
import { ActionBar, Field, FieldError, FormFeedback } from "../../_components/form-parts";
import { useIsFormModal } from "../../_components/form-modal";
import { MoreOptions } from "../../_components/more-options";
import { PUBLISHED_MESSAGE, PublishPreview, PublishSubmitButton, usePublishFlow, type PublishFormProps } from "../../_components/publish-preview";
import { ScheduleFields } from "../../_components/schedule-fields";
import { SectionTitle } from "../../_components/section-title";
import { useControlledForm } from "../../_components/use-controlled-form";
import { EVENT_PUBLISH_FIELDS, EventCardPreview, EventPreview, formatDeadline, registrationText, type PreviewRegistration } from "./event-preview";

type EventFormAction = (prevState: ActionResult | null, formData: FormData) => Promise<ActionResult>;

interface EventFormProps extends Omit<PublishFormProps<EventFormValues, EventFormAction>, "submitLabel"> {
  /** Where the event's registration is changed (Inscritos), when it has one: a refused date points there. */
  registrationHref?: string;
  /** A new event whose kind is already chosen (Inscritos creates only events with registration): no kind to choose. */
  fixedKind?: "registration";
  /** The stored registration of the event being edited, for the preview; it is changed only in Inscritos. */
  registration?: PreviewRegistration;
  /** The stored event's version (`updatedAt` as ISO) the form was opened on: a save over a newer one is refused (S1). */
  version?: string;
}

const TYPE_OPTIONS = [
  { value: "taller", label: "Taller" },
  { value: "charla", label: "Charla" },
  { value: "evento", label: "Evento" },
  { value: "comunidad", label: "Comunidad" },
  { value: "", label: "Sin tipo" },
] as const;

const KIND_OPTIONS = [
  { value: "announcement", label: "No, entrada libre" },
  { value: "registration", label: "Sí, con entrada" },
] as const;

const PRECISION_OPTIONS = [
  { value: "day", label: "Día exacto" },
  { value: "month", label: "Solo el mes" },
] as const;

/** The fields under "Más opciones": an error in one of them opens it. */
const MORE_OPTIONS_FIELDS = ["linkUrl", "linkLabel", "commitMessage", "slug"] as const;

/** The fields under «Programar publicación y retiro»: an error in one of them opens it. */
const SCHEDULE_FIELDS = ["publishAt", "unpublishAt"] as const;

/** The questions of a new event, one at a time, and the fields each one asks for. The last step reviews and publishes. */
const STEPS = [
  { title: "¿Qué van a hacer?", fields: ["title", "type", "description"] },
  { title: "¿Cuándo y dónde?", fields: ["date", "datePrecision", "hora", "lugar", "para"] },
  { title: "¿Hay que inscribirse?", fields: ["eventKind", "registrationMode", "registrationCapacity", "registrationDeadline"] },
  { title: "Revisa y publica", fields: [] },
] as const satisfies readonly { title: string; fields: readonly string[] }[];
const LAST_STEP = STEPS.length;

/** A month-only date travels as the first of its month (YYYY-MM-01); the month input shows YYYY-MM. */
const MONTH_INPUT_PATTERN = /^\d{4}-\d{2}$/;

/**
 * Controlled form: the values live in state and are submitted through
 * `startTransition`, never through `<form action>`, so a failed save keeps
 * everything the owner typed (React 19 resets uncontrolled fields after a
 * form action). `useControlledForm` does both, and checks every field before it submits.
 *
 * A new event is asked in four steps; an existing one is edited with the same groups on one page.
 */
export function EventForm({ action, initialValues = EMPTY_EVENT_FORM_VALUES, autosave = false, registrationHref, fixedKind, registration, version }: EventFormProps) {
  const { values, stored, setValues, bind, toggle, handleSubmit, review, submit, state, isPending, errors, formRef, autosaveStatus } = useControlledForm(action, fixedKind ? { ...initialValues, eventKind: fixedKind } : initialValues, {
    serialize: formValuesToFormData,
    autosave,
    version,
  });
  // A published event asks first, with the preview; a draft saves as it always did.
  const publishing = values.isPublished;
  const publish = usePublishFlow({ state, review, submit });
  const isEditing = initialValues.slug !== "";

  function setDatePrecision(datePrecision: string) {
    setValues((previous) => {
      const precision = datePrecision === "month" ? "month" : "day";
      const snapped = precision === "month" && previous.date.length === 10 ? `${previous.date.slice(0, 7)}-01` : previous.date;

      return { ...previous, datePrecision: precision, date: snapped };
    });
  }

  // Editing, a date before the registration's cierre is refused on `registrationDeadline`, which this form does not
  // have (it is set in Inscritos), so it shows on the date.
  const withRegistration = !isEditing && values.eventKind === "registration";
  // The registration the preview shows: the one a new event is created with, else the stored one.
  const ticket: PreviewRegistration | undefined = withRegistration
    ? {
        mode: values.registrationMode,
        capacity: values.registrationCapacity ? Number(values.registrationCapacity) : null,
        closes: values.registrationDeadline ? formatDeadline(values.registrationDeadline) : null,
      }
    : registration;
  const deadlineError = isEditing ? errors.registrationDeadline : undefined;
  const dateError = errors.date ?? (deadlineError ? `${deadlineError} Elige otra fecha o cambia el cierre en Inscritos.` : undefined);

  const what = (
    <>
      <Field label="Título" count={{ length: values.title.length, max: 120 }} error={errors.title} className={SPAN.row}>
        {(control) => <Input {...control} {...bind("title")} required maxLength={120} autoComplete="off" className="text-lg font-semibold" />}
      </Field>
      <div className={cn("grid min-w-0 content-start gap-1.5", SPAN.row)}>
        <Segmented
          legend="Tipo"
          name="type"
          value={values.type}
          options={TYPE_OPTIONS}
          onChange={(type) => setValues((previous) => ({ ...previous, type }))}
          aria-describedby={errors.type ? "type-error" : undefined}
          aria-invalid={errors.type ? true : undefined}
        />
        {errors.type ? <FieldError id="type-error" announce={false}>{errors.type}</FieldError> : null}
      </div>
      <Field label="Descripción" count={{ length: values.description.length, max: 600 }} error={errors.description} className={SPAN.row}>
        {(control) => <Textarea {...control} {...bind("description")} rows={4} maxLength={600} />}
      </Field>
    </>
  );

  const when = (
    <>
      <div className={cn("grid min-w-0 content-start gap-1.5", SPAN.row)}>
        <Segmented
          legend="¿Ya tienen el día?"
          name="datePrecision"
          value={values.datePrecision}
          options={PRECISION_OPTIONS}
          onChange={setDatePrecision}
          aria-describedby={errors.datePrecision ? "datePrecision-error" : undefined}
          aria-invalid={errors.datePrecision ? true : undefined}
        />
        {errors.datePrecision ? <FieldError id="datePrecision-error" announce={false}>{errors.datePrecision}</FieldError> : null}
      </div>
      <div className={cn("grid min-w-0 content-start gap-1.5", SPAN.text)}>
        <Field label={values.datePrecision === "month" ? "Mes" : "Fecha"} error={dateError}>
          {(control) =>
            values.datePrecision === "month" ? (
              <Input
                {...control}
                name="date"
                type="month"
                value={values.date.length === 10 ? values.date.slice(0, 7) : values.date}
                onChange={(event) =>
                  setValues((previous) => ({
                    ...previous,
                    date: MONTH_INPUT_PATTERN.test(event.target.value) ? `${event.target.value}-01` : event.target.value,
                  }))
                }
              />
            ) : (
              <Input {...control} {...bind("date")} type="date" />
            )
          }
        </Field>
        {deadlineError && registrationHref ? (
          <Link href={registrationHref} className="ad-link justify-self-start">
            Cambiar cupos y cierre
          </Link>
        ) : null}
      </div>
      <Field label="Hora" count={{ length: values.hora.length, max: 80 }} error={errors.hora} className={SPAN.text}>
        {(control) => <Input {...control} {...bind("hora")} maxLength={80} />}
      </Field>
      <Field label="Lugar" count={{ length: values.lugar.length, max: 80 }} error={errors.lugar} className={SPAN.text}>
        {(control) => <Input {...control} {...bind("lugar")} maxLength={80} />}
      </Field>
      <Field label="Para quién es" count={{ length: values.para.length, max: 80 }} error={errors.para} className={SPAN.text}>
        {(control) => <Input {...control} {...bind("para")} maxLength={80} />}
      </Field>
    </>
  );

  const highlights = (
    <Field label="Puntos destacados" hint="Uno por línea, hasta 8." error={errors.highlights} className={SPAN.row}>
      {(control) => <Textarea {...control} {...bind("highlights")} rows={4} />}
    </Field>
  );

  const moreOptions = (
    <MoreOptions invalid={MORE_OPTIONS_FIELDS.some((name) => errors[name])}>
      <Field label="Enlace" error={errors.linkUrl}>
        {(control) => <Input {...control} {...bind("linkUrl")} type="url" inputMode="url" />}
      </Field>
      <Field label="Texto del enlace" count={{ length: values.linkLabel.length, max: 80 }} error={errors.linkLabel}>
        {(control) => <Input {...control} {...bind("linkLabel")} maxLength={80} />}
      </Field>
      <Field label="Mensaje de commit" count={{ length: values.commitMessage.length, max: 80 }} error={errors.commitMessage}>
        {(control) => <Input {...control} {...bind("commitMessage")} maxLength={80} />}
      </Field>
      <Field label="Dirección en la página" hint={isEditing ? "Si la cambias, el enlace anterior deja de servir." : "Vacía sale del título."} error={errors.slug}>
        {(control) => <Input {...control} {...bind("slug")} maxLength={80} />}
      </Field>
    </MoreOptions>
  );

  const schedule = (
    <MoreOptions summary="Programar publicación y retiro" invalid={SCHEDULE_FIELDS.some((name) => errors[name])}>
      <ScheduleFields publishAt={bind("publishAt")} unpublishAt={bind("unpublishAt")} errors={errors} />
    </MoreOptions>
  );

  const preview = <EventCardPreview values={values} registration={ticket} />;

  if (!isEditing) {
    return (
      <EventSteps
        formRef={formRef}
        values={values}
        errors={errors}
        state={state}
        isPending={isPending}
        onContinue={review}
        onFinish={(event, isPublished) => {
          if (review(event)) submit({ isPublished });
        }}
        preview={preview}
        registration={ticket}
        questions={[
          what,
          when,
          <>
            {fixedKind ? null : (
              <Segmented
                legend={<span className="sr-only">{STEPS[2].title}</span>}
                name="eventKind"
                value={values.eventKind}
                options={KIND_OPTIONS}
                onChange={(eventKind) => setValues((previous) => ({ ...previous, eventKind: eventKind === "registration" ? "registration" : "announcement" }))}
                className={SPAN.row}
              />
            )}
            {withRegistration ? (
              <RegistrationSettingsFields
                legend="Quién puede inscribirse"
                mode={values.registrationMode}
                onModeChange={(mode) => setValues((previous) => ({ ...previous, registrationMode: mode === "open" ? "open" : "unl" }))}
                capacity={bind("registrationCapacity")}
                deadline={bind("registrationDeadline")}
                errors={errors}
              />
            ) : null}
          </>,
          <>
            {highlights}
            <div className={cn("grid gap-3", SPAN.row)}>
              <SwitchField label="Destacar en la página" {...toggle("featured")} />
              {schedule}
              {moreOptions}
            </div>
          </>,
        ]}
      />
    );
  }

  // Two zones (EditorSplit): the questions on the left; preview, state, schedule and the one primary button in the
  // panel on the right. The switches go under the title on a phone.
  return (
    <EditorSplit
      formRef={formRef}
      onSubmit={publishing ? publish.ask : handleSubmit}
      preview={preview}
      state={
        <>
          <SwitchField label="Publicado" {...toggle("isPublished")} />
          <SwitchField label="Destacado" {...toggle("featured")} />
        </>
      }
      schedule={schedule}
      status={<FormFeedback state={state} autosave={autosaveStatus} savedMessage={stored.isPublished ? PUBLISHED_MESSAGE : undefined} />}
      submit={<PublishSubmitButton isPending={isPending} publishing={publishing} label="Guardar cambios" className="lg:w-full" />}
      dialog={
        publish.open ? (
          <PublishPreview
            before={stored.isPublished ? stored : null}
            after={values}
            fields={EVENT_PUBLISH_FIELDS}
            render={(shown, changed, previous) => <EventPreview values={shown} changed={changed} previous={previous} registration={ticket} />}
            {...publish.dialog}
          />
        ) : null
      }
    >
      <div className="ad-sheet">
        <EditorGroup title={STEPS[0].title}>{what}</EditorGroup>
      </div>
      <div className="ad-sheet">
        <EditorGroup title={STEPS[1].title}>{when}</EditorGroup>
      </div>
      <div className="ad-sheet @container grid gap-5">
        {highlights}
        {moreOptions}
      </div>
    </EditorSplit>
  );
}

interface EventStepsProps {
  formRef: RefObject<HTMLFormElement | null>;
  values: EventFormValues;
  errors: Record<string, string | undefined>;
  state: ActionResult | null;
  isPending: boolean;
  /** Checks the fields of the step on screen; true when they pass. */
  onContinue: (event: FormEvent<HTMLFormElement>) => boolean;
  onFinish: (event: FormEvent<HTMLFormElement>, isPublished: boolean) => void;
  preview: ReactNode;
  registration?: PreviewRegistration;
  /** The fields of each step, in the order of `STEPS`. */
  questions: readonly ReactNode[];
}

/** A new event, one question at a time: how far it is, the question, and the next step always in reach. */
function EventSteps({ formRef, values, errors, state, isPending, onContinue, onFinish, preview, registration, questions }: EventStepsProps) {
  const requested = Number(useSearchParams()?.get("paso")) || 1;
  // Nobody lands on a step (a reload, an old address) while the one answer an event needs is missing.
  const step = values.title.trim() === "" ? 1 : Math.min(LAST_STEP, Math.max(1, Math.trunc(requested)));
  const heading = useRef<HTMLHeadingElement>(null);
  const inModal = useIsFormModal();
  const shown = useRef(step);
  const { title } = STEPS[step - 1]!;

  // The step is in the address, so the browser's Back goes to the previous question; the answers stay in the form. In
  // the modal Back closes the form, so there the steps add nothing to the history.
  function goToStep(next: number) {
    window.history[inModal ? "replaceState" : "pushState"](null, "", `?paso=${next}`);
  }

  // An answer the server refused is shown where it was asked.
  const goToRefused = useEffectEvent(() => {
    const refused = STEPS.findIndex(({ fields }) => fields.some((name) => errors[name])) + 1;

    if (refused > 0 && refused !== step) goToStep(refused);
  });

  useEffect(() => goToRefused(), [state]);

  // The next question starts at its first refused answer, or at its heading.
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    (formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? heading.current)?.focus();
  }, [step, formRef]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (step === LAST_STEP) {
      const button = (event.nativeEvent as SubmitEvent).submitter;

      onFinish(event, button instanceof HTMLButtonElement && button.value === "publicar");
    } else if (onContinue(event)) {
      goToStep(step + 1);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="ad-form">
      <section aria-labelledby="event-step" className="ad-sheet @container grid gap-6 md:p-8">
        <header className="grid gap-3">
          <p className="flex items-center gap-4 text-muted-foreground">
            <b className="font-semibold text-foreground">
              Paso {step} de {LAST_STEP}
            </b>
            <span aria-hidden="true" className="grid max-w-80 flex-1 grid-cols-4 gap-1.5">
              {STEPS.map((item, index) => (
                <i key={item.title} className={cn("h-2 rounded-full", index < step ? "bg-action" : "bg-wash")} />
              ))}
            </span>
          </p>
          <h2 ref={heading} id="event-step" tabIndex={-1} className="text-[clamp(1.5rem,2.3vw,2.25rem)] leading-[1.15] font-semibold tracking-[-0.02em] outline-none">
            {title}
          </h2>
        </header>

        {step === LAST_STEP ? <Review values={values} registration={registration} onChange={goToStep} /> : null}
        <div className="grid gap-5 @xl:grid-cols-12 @xl:gap-x-4">{questions[step - 1]}</div>

        <ActionBar className="mt-0 md:-mx-8 md:px-8 lg:-mb-8" status={<FormFeedback state={state} />}>
          {step > 1 ? (
            <Button variant={step === LAST_STEP ? "quiet" : "line"} onClick={() => goToStep(step - 1)} className={cn(step === LAST_STEP && "max-md:hidden")}>
              <Icon name="left" />
              Atrás
            </Button>
          ) : null}
          {step < LAST_STEP ? (
            <Button type="submit">Continuar</Button>
          ) : (
            <>
              {/* First, so Enter in a field never publishes. */}
              <Button type="submit" variant="line" aria-disabled={isPending || undefined}>
                Guardar sin publicar
              </Button>
              <Button type="submit" value="publicar" busy={isPending} aria-disabled={isPending || undefined} className="max-md:basis-full">
                {isPending ? "Guardando…" : "Publicar ahora"}
              </Button>
            </>
          )}
        </ActionBar>
      </section>

      <aside className={cn("ad-sheet grid gap-3 lg:sticky lg:top-5", step < LAST_STEP && "max-lg:hidden")}>
        <SectionTitle>Así se verá</SectionTitle>
        {preview}
        <p className="text-[0.9375rem] text-muted-foreground">Las fotos se agregan al guardarla.</p>
      </aside>
    </form>
  );
}

/** The answers in words, each with the way back to change it. */
function Review({ values, registration, onChange }: { values: EventFormValues; registration?: PreviewRegistration; onChange: (step: number) => void }) {
  const type = TYPE_OPTIONS.find(({ value }) => value === values.type);
  const lines = [
    { step: 1, label: "Qué", text: [values.title.trim(), type?.value ? type.label.toLowerCase() : ""].filter(Boolean).join(", ") },
    { step: 2, label: "Cuándo", text: [formatEventDate(values.date || null, values.datePrecision), values.hora.trim()].filter(Boolean).join(", ") },
    { step: 2, label: "Dónde y para quién", text: [values.lugar.trim(), values.para.trim()].filter(Boolean).join(", para ") || "Sin lugar todavía" },
    { step: 3, label: "Inscripción", text: registration ? registrationText(registration) : "No, entrada libre" },
  ];

  return (
    <ul className="grid gap-1.5">
      {lines.map(({ step, label, text }) => (
        <li key={label} className="flex items-center justify-between gap-4 rounded-[1.25rem] bg-pale py-2.5 pr-2 pl-5">
          <span className="min-w-0">
            <small className="block text-[0.9375rem] text-muted-foreground">{label}</small>
            <b className="font-semibold wrap-anywhere">{text}</b>
          </span>
          <Button variant="quiet" size="sm" onClick={() => onChange(step)}>
            Cambiar<span className="sr-only"> {label.toLowerCase()}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
