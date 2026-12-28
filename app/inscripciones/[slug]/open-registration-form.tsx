"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  CAPTCHA_LOAD_MESSAGE,
  endsRegistration,
  fieldMessage,
  OPEN_FIELDS,
  openPayload,
  outcomeMessage,
  submitOpenRegistration,
  validateOpenForm,
  type OpenField,
  type OpenFieldErrors,
  type OpenFormValues,
} from "@/interface/event-registration/open-registration";

import { RegistrationField } from "../_components/registration-field";
import { ClosedRegistration, MailGlyph, OtherActivities, PrivacyLink, Problem } from "../_components/ticket-parts";
import { TurnstileWidget } from "./turnstile-widget";

const MISSING_CHECK = "No pudimos comprobar que eres una persona. Completa la verificación e inténtalo de nuevo.";
const SEMESTERS = Array.from({ length: 12 }, (_, index) => String(index + 1));

/** `correcting`: back from "check your email" to fix a mistyped address. */
type Phase = { name: "form"; correcting?: true } | { name: "check_email"; email: string } | { name: "ended"; reason: "full" | "closed" | "not_found" };

interface OpenRegistrationFormProps {
  slug: string;
  /** Cloudflare Turnstile's public key; without it the form sends no token and the server decides. */
  siteKey: string | undefined;
  /**
   * Why registration is over, as the server sees it now; undefined while it is open. The page keeps
   * the form mounted either way, so whoever just asked keeps their "check your email" notice if the event fills meanwhile.
   */
  closed?: "full" | "closed";
  /** What one gets and how many are left, over the fields. */
  order: ReactNode;
}

/**
 * The public registration form of an event: no session, no account. It validates before sending, posts to the
 * same endpoint the landing used (so every server rule applies), and says what happened in the place the person
 * is looking: under the field it concerns, or in one alert for everything else.
 */
export function OpenRegistrationForm({ slug, siteKey, closed, order }: OpenRegistrationFormProps) {
  const router = useRouter();
  const id = useId();
  const [values, setValues] = useState<OpenFormValues>({ name: "", email: "", institution: "", career: "", semester: "" });
  const [errors, setErrors] = useState<OpenFieldErrors>({});
  // `about` says what the alert concerns: the browser's own check (no token yet, or the widget did not load), which a
  // fresh token settles, or the server's answer, which stays until the person sends again.
  const [notice, setNotice] = useState<{ message: string; shown: number; about: "check" | "answer" } | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [pending, setPending] = useState(false);
  const [resetCount, setResetCount] = useState(0);
  const sending = useRef(false);
  const token = useRef<string | null>(null);
  // The widget reported that it could not start and has given no token since: asking to complete it would lead nowhere.
  const widgetBroken = useRef(false);
  const noticeBox = useRef<HTMLDivElement>(null);
  const doneBox = useRef<HTMLDivElement>(null);

  const fieldId = (field: OpenField) => `${id}-${field}`;

  function focusField(field: OpenField) {
    document.getElementById(fieldId(field))?.focus();
  }

  // The alert and the confirmation take the focus when they appear: a keyboard user would otherwise never reach them.
  useEffect(() => {
    if (notice) noticeBox.current?.focus();
  }, [notice]);

  useEffect(() => {
    if (phase.name !== "form") doneBox.current?.focus();
    else if (phase.correcting) document.getElementById(`${id}-email`)?.focus();
  }, [phase, id]);

  function say(message: string, about: "check" | "answer" = "answer") {
    setNotice((previous) => ({ message, about, shown: (previous?.shown ?? 0) + 1 }));
  }

  function change(field: OpenField, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  const control = (field: OpenField, describedBy: string | undefined) => ({
    id: fieldId(field),
    name: field,
    className: "min-h-13 px-4",
    value: values[field],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => change(field, event.target.value),
    "aria-describedby": describedBy,
    "aria-invalid": errors[field] ? (true as const) : undefined,
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (sending.current) return;

    setNotice(null);

    const invalid = validateOpenForm(values);
    const firstInvalid = OPEN_FIELDS.find((field) => invalid[field]);

    setErrors(invalid);

    if (firstInvalid) return focusField(firstInvalid);

    if (siteKey && !token.current) return say(widgetBroken.current ? CAPTCHA_LOAD_MESSAGE : MISSING_CHECK, "check");

    sending.current = true;
    setPending(true);

    const outcome = await submitOpenRegistration(slug, openPayload(values, token.current));

    // A Turnstile token works once, whatever the answer was.
    token.current = null;
    setResetCount((count) => count + 1);
    sending.current = false;
    setPending(false);

    if (outcome.kind === "registered") {
      // Pending: no seat is taken until the person opens the link we just emailed, so the seats behind do not change.
      setPhase({ name: "check_email", email: values.email.trim() });
    } else if (outcome.kind === "field") {
      setErrors({ [outcome.field]: fieldMessage(outcome.field, values[outcome.field]) });
      focusField(outcome.field);
    } else if (outcome.kind === "duplicate") {
      setErrors({ email: outcomeMessage(outcome) });
      focusField("email");
    } else if (endsRegistration(outcome)) {
      setPhase({ name: "ended", reason: outcome.kind });
      router.refresh();
    } else {
      say(outcomeMessage(outcome, { widget: Boolean(siteKey) }));
    }
  }

  if (phase.name === "check_email") {
    return (
      <div ref={doneBox} role="status" tabIndex={-1} className="ins-got">
        <span className="ins-mark is-mail" aria-hidden="true">
          <MailGlyph />
        </span>
        <h2>Revisa tu correo.</h2>
        <p>
          Te escribimos a <b>{phase.email}</b>. Abre el enlace en las próximas 48 horas, pulsa <b>«Confirmar mi entrada»</b> y es tuya. Si no lo ves, busca en el correo no deseado.
        </p>
        {/* The values are still here and the form mounts a new captcha, so only the address is typed again. */}
        {closed ? null : (
          <button type="button" className="ins-link" onClick={() => setPhase({ name: "form", correcting: true })}>
            ¿Correo equivocado? Corrígelo
          </button>
        )}
      </div>
    );
  }

  if (phase.name === "ended") {
    return (
      <div ref={doneBox} role="status" tabIndex={-1} className="ins-got">
        {phase.reason === "not_found" ? (
          <>
            <h2>Esta actividad ya no recibe inscripciones.</h2>
            <OtherActivities />
          </>
        ) : (
          <ClosedRegistration state={phase.reason} />
        )}
      </div>
    );
  }

  if (closed) return <ClosedRegistration state={closed} />;

  return (
    <>
      {order}
      <form onSubmit={handleSubmit} noValidate aria-busy={pending || undefined} className="ins-form">
        <RegistrationField id={fieldId("name")} label="Nombre completo" error={errors.name}>
          {(described) => <Input {...control("name", described)} autoComplete="name" required />}
        </RegistrationField>
        <RegistrationField id={fieldId("email")} label="Correo" error={errors.email}>
          {(described) => <Input {...control("email", described)} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required />}
        </RegistrationField>
        <RegistrationField id={fieldId("institution")} label="Institución" error={errors.institution}>
          {(described) => <Input {...control("institution", described)} autoComplete="organization" required />}
        </RegistrationField>
        <div className="ins-pair">
          <RegistrationField id={fieldId("career")} label="Carrera (opcional)" error={errors.career}>
            {(described) => <Input {...control("career", described)} autoComplete="off" />}
          </RegistrationField>
          <RegistrationField id={fieldId("semester")} label="Ciclo (opcional)" error={errors.semester}>
            {(described) => (
              <Select {...control("semester", described)}>
                <option value="">—</option>
                {SEMESTERS.map((semester) => (
                  <option key={semester} value={semester}>
                    {semester}
                  </option>
                ))}
              </Select>
            )}
          </RegistrationField>
        </div>

        {siteKey ? (
          <TurnstileWidget
            siteKey={siteKey}
            resetCount={resetCount}
            onToken={(value) => {
              token.current = value;
              if (value) widgetBroken.current = false;

              // The widget is reset after every answer and usually passes again by itself: that new token must not
              // erase what the server just said.
              if (value) setNotice((previous) => (previous?.about === "check" ? null : previous));
            }}
            // The same goes for a widget that fails after an answer: what the server said stays, and the next submit
            // says that the verification could not load, with the way out.
            onError={() => {
              widgetBroken.current = true;
              if (notice?.about !== "answer") say(CAPTCHA_LOAD_MESSAGE, "check");
            }}
          />
        ) : null}

        {notice ? <Problem boxRef={noticeBox}>{notice.message}</Problem> : null}

        <Button type="submit" className="w-full" aria-disabled={pending || undefined}>
          {pending ? "Enviando…" : "Conseguir entrada"}
        </Button>
        <p className="ins-small">
          La confirmas desde tu correo. Usamos tus datos solo para esta actividad y los borramos 90 días después. <PrivacyLink />
        </p>
      </form>
    </>
  );
}
