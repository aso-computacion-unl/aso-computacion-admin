// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: (await import("@/tests/support/live-search-params")).useLiveSearchParams,
}));

import { ToastProvider } from "../../../../app/admin/_components/toast";
import { FormModal } from "../../../../app/admin/_components/form-modal";
import { EventForm } from "../../../../app/admin/events/_components/event-form";
import { ValidationError } from "@/domain/domain-error";
import { DEADLINE_AFTER_EVENT_MESSAGE } from "@/domain/event-registration";
import { mapActionError, type ActionResult } from "@/interface/admin/action-result";
import { EMPTY_EVENT_FORM_VALUES, type EventFormValues } from "@/interface/admin/events/event-form-values";
import { followHistory, goBack } from "@/tests/support/live-search-params";
import { click, mount, settle, typeInto, unmountAll } from "@/tests/support/dom";

import { controlsPerLabel } from "./one-control-per-label";

beforeAll(followHistory);

beforeEach(() => {
  window.history.replaceState(null, "", "/admin/events/new");
});

afterEach(async () => {
  await unmountAll();
});

type Action = (previous: ActionResult | null, formData: FormData) => Promise<ActionResult>;

const ok: Action = async () => ({ success: true });
const mountForm = (action: Action = ok, initial: Partial<EventFormValues> = {}) =>
  mount(createElement(ToastProvider, null, createElement(EventForm, { action, initialValues: { ...EMPTY_EVENT_FORM_VALUES, ...initial } })));

/** An event that exists: its editor shows every group on one page. */
const mountEditing = (action: Action = ok, initial: Partial<EventFormValues> = {}, props: { registrationHref?: string } = {}) =>
  mount(createElement(ToastProvider, null, createElement(EventForm, { action, ...props, initialValues: { ...EMPTY_EVENT_FORM_VALUES, title: "Taller", slug: "taller", ...initial } })));

const labelled = (host: HTMLElement, text: string) => [...host.querySelectorAll("label")].find((label) => label.textContent === text);
const field = (host: HTMLElement, text: string) => host.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[id="${labelled(host, text)!.htmlFor}"]`)!;
const disclosure = (host: HTMLElement, summary: string) => [...host.querySelectorAll("details")].find((details) => details.querySelector("summary")?.textContent === summary)!;
const moreOptions = (host: HTMLElement) => disclosure(host, "Más opciones");
const schedule = (host: HTMLElement) => disclosure(host, "Programar publicación y retiro");
const publication = (host: HTMLElement) => host.querySelector<HTMLElement>('[data-slot="publish-side"]')!;
const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((candidate) => candidate.textContent === text)!;
const question = (host: HTMLElement) => host.querySelector("h2")!.textContent;
const next = (host: HTMLElement) => click(button(host, "Continuar"));
/** Answers the title and goes to the step. */
const goTo = async (host: HTMLElement, step: number, title = "Taller") => {
  await typeInto(field(host, "Título"), title);
  for (let at = 1; at < step; at += 1) await next(host);
};
const submit = (host: HTMLElement) => click(host.querySelector('button[type="submit"]')!);
const sent = (action: ReturnType<typeof vi.fn>) => action.mock.calls.at(-1)![1] as FormData;
const switchNamed = (host: HTMLElement, name: string) => [...host.querySelectorAll<HTMLInputElement>('[role="switch"]')].find((input) => input.closest("label")?.textContent === name)!;

const OUTSIDE = ["Título", "Descripción", "Hora", "Lugar", "Para quién es", "Puntos destacados"];
const INSIDE = ["Mensaje de commit", "Enlace", "Texto del enlace", "Dirección en la página"];
const SCHEDULED = ["Publicar el", "Retirar el"];

describe("the event editor's \"Más opciones\"", () => {
  it("shows only what the event needs to exist, with everything else in one closed disclosure", async () => {
    const host = await mountEditing();
    const details = moreOptions(host);

    expect(host.querySelectorAll("details")).toHaveLength(2);
    expect(details.open).toBe(false);
    expect(schedule(host).open).toBe(false);
    for (const text of OUTSIDE) expect(details.contains(field(host, text)), text).toBe(false);
    for (const text of INSIDE) expect(details.contains(field(host, text)), text).toBe(true);
    for (const text of SCHEDULED) expect(schedule(host).contains(field(host, text)), text).toBe(true);
    for (const name of ["Publicado", "Destacado"]) {
      expect(publication(host).contains(switchNamed(host, name)), name).toBe(true);
      expect(details.contains(switchNamed(host, name)) || schedule(host).contains(switchNamed(host, name)), name).toBe(false);
    }
    expect(host.querySelector('input[name="datePrecision"]')).not.toBeNull();
    expect(host.querySelector('input[name="type"]')).not.toBeNull();
  });

  it("opens with a click on its summary", async () => {
    const host = await mountEditing();

    await click(moreOptions(host).querySelector("summary")!);

    expect(moreOptions(host).open).toBe(true);
  });

  it("opens, and keeps the invalid field in view, when the browser check finds an error inside it", async () => {
    const host = await mountEditing();

    await typeInto(field(host, "Enlace"), "no es un enlace");
    await submit(host);

    expect(moreOptions(host).open).toBe(true);
    expect(field(host, "Enlace").getAttribute("aria-invalid")).toBe("true");
    expect(moreOptions(host).textContent).toContain("Usa un enlace que empiece con https://");
  });

  it("opens when the server refuses a field inside it, and stays closed when the error is outside", async () => {
    const inside = await mountEditing(async () => ({ fieldErrors: { linkLabel: "Usa hasta 80 caracteres." } }));

    await submit(inside);
    await settle();

    expect(moreOptions(inside).open).toBe(true);
    expect(moreOptions(inside).textContent).toContain("Usa hasta 80 caracteres.");

    const outside = await mountEditing(async () => ({ fieldErrors: { description: "Usa hasta 600 caracteres." } }));

    await submit(outside);
    await settle();

    expect(moreOptions(outside).open).toBe(false);
    expect(outside.textContent).toContain("Usa hasta 600 caracteres.");
  });

  it("opens «Programar publicación y retiro» when the server refuses a date inside it, and leaves «Más opciones» closed", async () => {
    const host = await mountEditing(async () => ({ fieldErrors: { publishAt: "Elige una fecha futura." } }));

    await submit(host);
    await settle();

    expect(schedule(host).open).toBe(true);
    expect(schedule(host).textContent).toContain("Elige una fecha futura.");
    expect(moreOptions(host).open).toBe(false);
  });
});

describe("the preview beside the event editor", () => {
  const preview = (host: HTMLElement) => host.querySelector('[aria-label="Así se verá en la página"]')!.textContent;

  it("follows the event while it is typed", async () => {
    const host = await mountEditing(ok, { title: "", type: "taller", date: "2026-12-12" });

    expect(preview(host)).toContain("Sin título");

    await typeInto(field(host, "Título"), "Taller de Git");
    await typeInto(field(host, "Hora"), "15:00");
    await typeInto(field(host, "Lugar"), "Lab 2");

    expect(preview(host)).toBe("TallerTaller de Git12 dic 2026, 15:00, Lab 2");
  });

  it("adds the registration of a new event, its cierre read as written", async () => {
    const host = await mountForm(ok, { eventKind: "registration", registrationMode: "open", registrationCapacity: "30", registrationDeadline: "2026-12-10T23:59" });

    expect(preview(host)).toContain("Inscripción: 30 cupos. Cualquier persona. Hasta el 10 dic 2026, 23:59.");
  });
});

describe("the labels of the event editor", () => {
  it("name one control each", async () => {
    const perLabel = controlsPerLabel(await mountEditing());

    for (const text of ["Publicar el", "Dirección en la página", "Puntos destacados"]) expect(perLabel.get(text)?.size, text).toBe(1);
    for (const [text, controls] of perLabel) expect(controls.size, text).toBe(1);
  });
});

describe("the event editor's date type", () => {
  it("switches to a month-only date with one click and back, showing Mes instead of Fecha", async () => {
    const host = await mountEditing();
    const radio = (value: string) => host.querySelector<HTMLInputElement>(`input[name="datePrecision"][value="${value}"]`)!;

    expect(radio("day").checked).toBe(true);
    expect(labelled(host, "Fecha")).toBeDefined();

    await click(radio("month"));

    expect(radio("month").checked).toBe(true);
    expect(radio("day").checked).toBe(false);
    expect(labelled(host, "Mes")).toBeDefined();
    expect(field(host, "Mes").type).toBe("month");

    await click(radio("day"));

    expect(radio("day").checked).toBe(true);
    expect(labelled(host, "Fecha")).toBeDefined();
  });
});

const kind = (host: HTMLElement, value: "announcement" | "registration") => host.querySelector<HTMLInputElement>(`input[name="eventKind"][value="${value}"]`);

describe("a new event, one question at a time", () => {
  it("asks the four questions in order, each with only its own fields", async () => {
    const host = await mountForm();

    expect(question(host)).toBe("¿Qué van a hacer?");
    expect(host.textContent).toContain("Paso 1 de 4");
    expect(labelled(host, "Fecha")).toBeUndefined();

    await goTo(host, 2);
    expect(question(host)).toBe("¿Cuándo y dónde?");
    expect(labelled(host, "Título")).toBeUndefined();
    expect(labelled(host, "Fecha")).toBeDefined();

    await next(host);
    expect(question(host)).toBe("¿Hay que inscribirse?");

    await next(host);
    expect(question(host)).toBe("Revisa y publica");
    expect(button(host, "Continuar")).toBeUndefined();
  });

  it("does not go on without a title, and says so on the field", async () => {
    const action = vi.fn(ok);
    const host = await mountForm(action);

    await next(host);

    expect(question(host)).toBe("¿Qué van a hacer?");
    expect(field(host, "Título").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(field(host, "Título"));
    expect(action).not.toHaveBeenCalled();
  });

  it("keeps the answers with «Atrás» and with the browser's Back, and moves the focus to the question", async () => {
    const host = await mountForm();

    await goTo(host, 2);
    expect(document.activeElement?.textContent).toBe("¿Cuándo y dónde?");
    await typeInto(field(host, "Lugar"), "Lab 2");
    await next(host);

    await goBack();
    expect(question(host)).toBe("¿Cuándo y dónde?");
    expect(field(host, "Lugar").value).toBe("Lab 2");

    await click(button(host, "Atrás"));
    expect(field(host, "Título").value).toBe("Taller");
  });

  it("starts at the first question when the address names a later one and there is no title", async () => {
    window.history.replaceState(null, "", "/admin/events/new?paso=4");

    expect(question(await mountForm())).toBe("¿Qué van a hacer?");
  });

  it("adds nothing to the history inside the modal, where Back closes the form", async () => {
    const host = await mount(createElement(ToastProvider, null, createElement(FormModal, null, createElement(EventForm, { action: ok, fixedKind: "registration" }))));
    const before = window.history.length;

    await goTo(host, 3);

    expect(question(host.querySelector("form")!)).toBe("¿Hay que inscribirse?");
    expect(window.history.length).toBe(before);
  });

  it("sums the answers up at the end, each with its way back", async () => {
    const host = await mountForm(ok, { type: "taller", date: "2026-12-12", hora: "15:00", lugar: "Lab 2" });

    await goTo(host, 4);

    for (const text of ["Taller, taller", "12 dic 2026, 15:00", "Lab 2", "No, entrada libre"]) expect(host.textContent).toContain(text);

    await click(button(host, "Cambiar cuándo"));
    expect(question(host)).toBe("¿Cuándo y dónde?");
  });

  it("saves without publishing, or publishes, by the button pressed; Enter never publishes", async () => {
    const action = vi.fn(ok);
    const host = await mountForm(action);

    await goTo(host, 4);
    expect(host.querySelector('button[type="submit"]')!.textContent).toBe("Guardar sin publicar");

    await click(button(host, "Guardar sin publicar"));
    await settle();
    expect(sent(action).has("isPublished")).toBe(false);

    await click(button(host, "Publicar ahora"));
    await settle();
    expect(sent(action).get("isPublished")).toBe("on");
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("opens the question whose answer the server refused, on that field", async () => {
    const host = await mountForm(async () => ({ fieldErrors: { lugar: "Usa hasta 80 caracteres." } }));

    await goTo(host, 4);
    await click(button(host, "Guardar sin publicar"));
    await settle();

    expect(question(host)).toBe("¿Cuándo y dónde?");
    expect(document.activeElement).toBe(field(host, "Lugar"));
    expect(host.textContent).toContain("Usa hasta 80 caracteres.");
  });

  it("says when the photos are added", async () => {
    expect((await mountForm()).textContent).toContain("Las fotos se agregan al guardarla.");
    expect((await mountEditing()).textContent).not.toContain("Las fotos se agregan");
  });
});

describe("whether a new event takes registrations (event-kinds S1-S3)", () => {
  it("starts as open entry, with no registration fields", async () => {
    const host = await mountForm();

    await goTo(host, 3);

    expect(kind(host, "announcement")?.closest("label")?.textContent).toBe("No, entrada libre");
    expect(kind(host, "registration")?.closest("label")?.textContent).toBe("Sí, con entrada");
    expect(kind(host, "announcement")?.checked).toBe(true);
    expect(labelled(host, "Cupos")).toBeUndefined();
    expect(host.querySelector('input[name="registrationMode"]')).toBeNull();
  });

  it("asks how people sign up and sends the kind with its settings", async () => {
    const action = vi.fn(ok);
    const host = await mountForm(action);

    await goTo(host, 3);
    await click(kind(host, "registration")!);
    await click(host.querySelector<HTMLInputElement>('input[name="registrationMode"][value="open"]')!);
    await typeInto(field(host, "Cupos"), "30");
    await typeInto(field(host, "Hasta cuándo se inscriben"), "2099-11-27T18:00");
    await next(host);
    await submit(host);
    await settle();

    expect(Object.fromEntries(["eventKind", "registrationMode", "registrationCapacity", "registrationDeadline"].map((key) => [key, sent(action).get(key)]))).toEqual({
      eventKind: "registration",
      registrationMode: "open",
      registrationCapacity: "30",
      registrationDeadline: "2099-11-27T18:00",
    });
  });

  it("shows a refused cierre on its own field; going back to open entry drops it, never onto Fecha (R3-002)", async () => {
    const host = await mountForm(async () => mapActionError(new ValidationError("registrationDeadline", DEADLINE_AFTER_EVENT_MESSAGE)));

    await goTo(host, 3);
    await click(kind(host, "registration")!);
    await next(host);
    await submit(host);
    await settle();

    expect(question(host)).toBe("¿Hay que inscribirse?");
    expect(field(host, "Hasta cuándo se inscriben").getAttribute("aria-invalid")).toBe("true");

    await click(kind(host, "announcement")!);
    expect(host.textContent).not.toContain(DEADLINE_AFTER_EVENT_MESSAGE);

    await click(button(host, "Atrás"));
    expect(field(host, "Fecha").getAttribute("aria-invalid")).not.toBe("true");
  });

  it("from Inscritos (S3-S4) has no kind to choose: the registration fields show and travel with the kind", async () => {
    const action = vi.fn(ok);
    const host = await mount(createElement(ToastProvider, null, createElement(EventForm, { action, fixedKind: "registration" })));

    await goTo(host, 3);
    expect(host.querySelector('input[name="eventKind"]')).toBeNull();
    await typeInto(field(host, "Cupos"), "30");
    await next(host);
    await submit(host);
    await settle();

    expect(sent(action).get("eventKind")).toBe("registration");
    expect(sent(action).get("registrationMode")).toBe("unl");
    expect(sent(action).get("registrationCapacity")).toBe("30");
  });

  it("is not asked when editing an event, and a save sends no registration setting (S3)", async () => {
    const action = vi.fn(ok);
    const host = await mountEditing(action);

    expect(host.querySelector('input[name="eventKind"], input[name="registrationMode"]')).toBeNull();
    expect(labelled(host, "Cupos")).toBeUndefined();

    await submit(host);
    await settle();

    for (const key of ["eventKind", "registrationMode", "registrationCapacity", "registrationDeadline", "confirmRegistrationChange"]) {
      expect(sent(action).has(key)).toBe(false);
    }
  });
});

describe("a date before the registration's cierre (S3, S4)", () => {
  const refused: Action = async () => mapActionError(new ValidationError("registrationDeadline", DEADLINE_AFTER_EVENT_MESSAGE));
  const mountRefused = (registrationHref?: string) => mountEditing(refused, { date: "2099-11-28" }, { registrationHref });

  it("shows the refusal on the date, which this form has, with the way to move the cierre in Inscritos", async () => {
    const host = await mountRefused("/admin/registrations/e1/edit");

    await typeInto(field(host, "Fecha"), "2099-11-20");
    await submit(host);
    await settle();

    const date = field(host, "Fecha");
    const describedBy = date.getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)?.textContent).join(" ");

    expect(date.getAttribute("aria-invalid")).toBe("true");
    expect(describedBy).toContain("El cierre de la inscripción no puede ser posterior al día del evento.");
    expect(describedBy).toContain("Inscritos");
    expect(host.querySelector<HTMLAnchorElement>('a[href="/admin/registrations/e1/edit"]')?.textContent).toBe("Cambiar cupos y cierre");
  });

  it("still shows it on the date without a link when the page gives none", async () => {
    const host = await mountRefused();

    await submit(host);
    await settle();

    expect(field(host, "Fecha").getAttribute("aria-invalid")).toBe("true");
    expect(host.textContent).toContain("El cierre de la inscripción no puede ser posterior al día del evento.");
    expect(host.querySelector('a[href^="/admin/registrations"]')).toBeNull();
  });
});

describe("the counters of the event editor", () => {
  it("appear only near the limit (80% or more)", async () => {
    const host = await mountForm();
    const counters = () => host.textContent!.match(/\d+ \/ \d+/g) ?? [];

    expect(counters()).toEqual([]);

    await typeInto(field(host, "Título"), "T".repeat(95));
    expect(counters()).toEqual([]);

    await typeInto(field(host, "Título"), "T".repeat(96));
    expect(counters()).toEqual(["96 / 120"]);

    await typeInto(field(host, "Descripción"), "D".repeat(480));
    expect(counters()).toEqual(["96 / 120", "480 / 600"]);
  });
});

describe("the side column of the event editor (08)", () => {
  it("holds Publicación and the save bar, with both switches in the state row", async () => {
    const host = await mount(
      createElement(ToastProvider, null, createElement(EventForm, { action: ok, initialValues: { ...EMPTY_EVENT_FORM_VALUES, slug: "taller" } })),
    );
    const side = publication(host);
    const state = host.querySelector('[data-slot="publish-state"]')!;

    expect(side.querySelector('[data-slot="action-bar"]')).not.toBeNull();
    expect(state.contains(switchNamed(host, "Publicado"))).toBe(true);
    expect(state.contains(switchNamed(host, "Destacado"))).toBe(true);
    expect(host.querySelectorAll('[role="switch"]')).toHaveLength(2);
  });
});
