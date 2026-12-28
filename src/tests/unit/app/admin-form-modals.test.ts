// @vitest-environment jsdom
import { existsSync } from "node:fs";
import path from "node:path";

import { act, createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { click, mount, settle, typeInto, unmountAll } from "@/tests/support/dom";

const { router, faqMock, eventMock } = vi.hoisted(() => ({
  router: { back: vi.fn(), push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() },
  faqMock: vi.fn(),
  eventMock: vi.fn(),
}));

vi.mock("next/navigation", async (importOriginal) => ({ ...(await importOriginal<object>()), useRouter: () => router }));

const actions = vi.hoisted(() => (...names: string[]) => Object.fromEntries(names.map((name) => [name, vi.fn()])));

vi.mock("@/interface/admin/faqs/actions", () => actions("createFaq", "updateFaq"));
vi.mock("@/interface/admin/faqs/faqs-admin-read", () => ({ getAdminFaq: faqMock }));
vi.mock("@/interface/admin/commands/actions", () => actions("createCommand"));
vi.mock("@/interface/admin/pillars/actions", () => actions("createPillar"));
vi.mock("@/interface/admin/socials/actions", () => actions("createSocialLink"));
vi.mock("@/interface/admin/board/actions", () => actions("createBoardMember"));
vi.mock("@/interface/admin/sponsors/actions", () => actions("createSponsor"));
vi.mock("@/interface/admin/events/actions", () => actions("createEventWithRegistration"));
vi.mock("@/interface/admin/event-registrations/actions", () => actions("updateEventRegistration"));
vi.mock("@/interface/admin/events/events-admin-read", () => ({ getAdminEvent: eventMock }));

import { AUTOSAVE_DELAY_MS } from "../../../../app/admin/_components/use-controlled-form";
import { FormLayout } from "../../../../app/admin/_components/form-layout";
import { FormModal } from "../../../../app/admin/_components/form-modal";
import { UnsavedChangesProvider } from "../../../../app/admin/_components/unsaved-changes";
import { ToastProvider } from "../../../../app/admin/_components/toast";
import NewBoardMemberModal from "../../../../app/admin/board/@modal/(.)new/page";
import NewCommandModal from "../../../../app/admin/commands/@modal/(.)new/page";
import FaqsModalDefault from "../../../../app/admin/faqs/@modal/default";
import FaqsModalList from "../../../../app/admin/faqs/@modal/page";
import EditFaqModal from "../../../../app/admin/faqs/@modal/(.)[id]/edit/page";
import NewFaqModal from "../../../../app/admin/faqs/@modal/(.)new/page";
import EditFaqPage from "../../../../app/admin/faqs/[id]/edit/page";
import { FaqForm } from "../../../../app/admin/faqs/_components/faq-form";
import NewFaqPage from "../../../../app/admin/faqs/new/page";
import NewPillarModal from "../../../../app/admin/pillars/@modal/(.)new/page";
import EditRegistrationModal from "../../../../app/admin/registrations/@modal/(.)[id]/edit/page";
import NewRegistrationModal from "../../../../app/admin/registrations/@modal/(.)new/page";
import NewSocialLinkModal from "../../../../app/admin/socials/@modal/(.)new/page";
import NewSponsorModal from "../../../../app/admin/sponsors/@modal/(.)new/page";

const SECTIONS = ["faqs", "commands", "board", "pillars", "sponsors", "socials", "registrations"] as const;
const ADMIN = path.resolve(__dirname, "../../../../app/admin");
const html = (element: ReactElement) => renderToStaticMarkup(element);
const names = (markup: string) => [...markup.matchAll(/\bname="([^"]+)"/g)].map((match) => match[1]).sort();

/** The dialog's opening tag and the element that names it, by `aria-labelledby`. */
function dialogOf(markup: string) {
  const tag = markup.match(/<div[^>]*role="dialog"[^>]*>/)?.[0] ?? "";
  const labelledBy = tag.match(/aria-labelledby="([^"]+)"/)?.[1] ?? "";
  const name = markup.match(new RegExp(`<h2[^>]*id="${labelledBy.replace(/[:«»]/g, "\\$&")}"[^>]*>([^<]*)</h2>`))?.[1];

  return { tag, name };
}

beforeEach(() => {
  for (const fn of Object.values(router)) fn.mockReset();
  faqMock.mockReset().mockResolvedValue({ question: "¿Cómo entro?", answer: "Con su cuenta.", command: null, isPublished: false });
  eventMock.mockReset();
});

afterEach(async () => {
  await unmountAll();
});

describe("short forms open as a modal over their list (S2)", () => {
  it.each(SECTIONS)("%s: a layout with the @modal slot, its empty default and list page, and the intercepted new and edit pages", (section) => {
    for (const file of ["layout.tsx", "@modal/default.tsx", "@modal/page.tsx", "@modal/(.)new/page.tsx", "@modal/(.)[id]/edit/page.tsx"]) {
      expect(existsSync(path.join(ADMIN, section, file)), `${section}/${file}`).toBe(true);
    }
  });

  it("renders nothing in the slot by default and on the list itself, so the modal closes when the list is reached", () => {
    expect(FaqsModalDefault()).toBeNull();
    expect(FaqsModalList()).toBeNull();
  });

  it("puts the create form inside a modal dialog named by the form's title, marked as admin, with a close button", () => {
    const markup = html(NewFaqModal());
    const { tag, name } = dialogOf(markup);

    expect(tag).toContain('aria-modal="true"');
    expect(name).toBe("Agregar una pregunta");
    expect(markup).toMatch(/data-area="admin"[^>]*>\s*<div[^>]*role="dialog"/);
    expect(markup).toContain('aria-label="Cerrar"');
    // The dialog carries its own title: no page heading and no back link inside it.
    expect(markup).not.toContain("<h1");
    expect(markup).not.toContain("Volver a preguntas");
    expect(markup).toContain('data-slot="action-bar"');
  });

  it("renders the same form in the modal and on the page: same fields, same submit", async () => {
    const modal = html(NewFaqModal());
    const page = html(NewFaqPage());
    const bare = html(createElement(FaqForm, { action: vi.fn(), submitLabel: "Crear pregunta" }));

    expect(names(modal)).toEqual(names(page));
    expect(names(modal)).toEqual(names(bare));
    expect(names(modal)).toEqual(expect.arrayContaining(["question", "answer"]));
    expect(modal.match(/type="submit"/g)).toHaveLength(1);
    expect(modal).toContain("Guardar<");

    const edit = { params: Promise.resolve({ id: "f1" }) };
    const editModal = html(await EditFaqModal(edit));
    const editPage = html(await EditFaqPage(edit));

    expect(dialogOf(editModal).name).toBe("¿Cómo entro?");
    expect(names(editModal)).toEqual(names(editPage));
  });

  it.each([
    ["commands", NewCommandModal, "Agregar un comando"],
    ["board", NewBoardMemberModal, "Agregar a una persona"],
    ["pillars", NewPillarModal, "Agregar una idea"],
    ["sponsors", NewSponsorModal, "Agregar un aliado"],
    ["socials", NewSocialLinkModal, "Agregar una red"],
    ["registrations", NewRegistrationModal, "Crear una actividad con inscripción"],
  ] as const)("%s: the create form opens in the same modal", (_section, Modal, title) => {
    expect(dialogOf(html(Modal())).name).toBe(title);
  });

  it("opens «Cupos y cierre» over the panel (S1)", async () => {
    eventMock.mockResolvedValue({ id: "e1", title: "Taller de Git", date: "2099-11-28", datePrecision: "day", lugar: "Lab 2", isPublished: true, registrationMode: "open", registrationCapacity: 40, registrationDeadline: null, registeredCount: 7, updatedAt: new Date("2026-11-30T12:00:00.000Z") });

    const markup = html(await EditRegistrationModal({ params: Promise.resolve({ id: "e1" }) }));

    expect(dialogOf(markup).name).toBe("Cupos y cierre");
    expect(markup).toContain("Taller de Git");
    expect(markup).toContain('name="registrationCapacity"');
  });
});

describe("closing the form modal", () => {
  const saved = async () => ({ success: true }) as const;
  const open = (action: () => Promise<{ success: true }> = saved, autosave = false) =>
    mount(
      createElement(
        UnsavedChangesProvider,
        null,
        createElement(
          ToastProvider,
          null,
          createElement(
            FormModal,
            null,
            createElement(
              FormLayout,
              { backHref: "/admin/faqs", backLabel: "Volver a preguntas", title: "¿Q?", status: "borrador" } as never,
              createElement(FaqForm, { action, autosave, submitLabel: "Guardar cambios", initialValues: { question: "¿Q?", answer: "R", command: "", isPublished: false } }),
            ),
          ),
        ),
      ),
    );
  const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
  const field = (text: string) => {
    const label = [...document.querySelectorAll("label")].find((candidate) => candidate.textContent === text)!;

    return document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[id="${label.htmlFor}"]`)!;
  };
  const press = (key: string) => act(async () => void dialog().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));

  it("takes the focus, and gives it back to what opened it", async () => {
    const opener = document.createElement("a");

    opener.href = "/admin/faqs/new";
    document.body.append(opener);
    opener.focus();
    await open();
    expect(document.activeElement).toBe(dialog());

    await unmountAll();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it.each([
    ["the close button", () => click(document.querySelector('[aria-label="Cerrar"]')!)],
    ["Escape", () => press("Escape")],
    ["the backdrop", () => click(dialog().parentElement!)],
  ] as const)("goes back to the list, once, with %s", async (_how, close) => {
    await open();
    await close();
    await close();

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("asks before it closes over unsaved changes, and stays on «Seguir editando»", async () => {
    await open();
    await typeInto(field("Respuesta"), "Otra respuesta");

    await click(document.querySelector('[aria-label="Cerrar"]')!);
    const question = document.querySelector('[role="alertdialog"]');

    expect(question?.textContent).toContain("¿Salir sin guardar?");
    expect(router.back).not.toHaveBeenCalled();

    await click([...question!.querySelectorAll("button")].find((button) => button.textContent === "Salir sin guardar")!);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("closes once after a save by hand succeeds, back to the refreshed list", async () => {
    await open();
    await typeInto(field("Respuesta"), "Otra respuesta");

    await act(async () => void document.querySelector("form")!.requestSubmit());
    await settle();

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("stays open while a draft saves by itself", async () => {
    const action = vi.fn(saved);

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      await open(action, true);
      await typeInto(field("Respuesta"), "Otra respuesta");
      await act(async () => void (await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2)));
    } finally {
      vi.useRealTimers();
    }

    expect(action).toHaveBeenCalledTimes(1);
    expect(router.back).not.toHaveBeenCalled();
  });
});
