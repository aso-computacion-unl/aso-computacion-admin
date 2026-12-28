// @vitest-environment jsdom
import { act, createElement, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setForumThreadHidden: vi.fn(),
  setForumReplyHidden: vi.fn(),
  setForumThreadLocked: vi.fn(),
  setForumMemberSuspended: vi.fn(),
  decideForumReports: vi.fn(),
  undoForumDecision: vi.fn(),
  undoForumThreadLock: vi.fn(),
  undoForumMemberSuspension: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/interface/admin/forum/moderation-actions", () => mocks);

import type { ForumReportItemResult } from "@/application";
import { ReportCard } from "../../../../app/admin/foro/reportes/_components/report-controls";
import { ReportQueue } from "../../../../app/admin/foro/reportes/_components/report-queue";
import { ToastProvider } from "../../../../app/admin/_components/toast";
import { click, mount, settle, typeInto, unmountAll } from "@/tests/support/dom";

const AT = new Date("2026-10-27T12:00:00.000Z");
const THREAD = { kind: "thread", id: "t1" };
const TAKEN = { at: AT, reportIds: ["p1", "p2"], hidden: true, wasBest: false };

const item = (target: Partial<ForumReportItemResult["target"]> = {}, decision: ForumReportItemResult["decision"] = null): ForumReportItemResult => ({
  reports: ["p1", "p2"].map((id) => ({ id, reason: `Motivo ${id}`, createdAt: AT, reporterName: "Beto" })),
  decision,
  target: { kind: "thread", id: "t1", threadId: "t1", threadTitle: "Duda", categoryName: "General", postedAt: AT, excerpt: "x", body: "x", authorId: "m1", authorName: "Ana", authorSuspended: false, hidden: false, locked: false, ...target },
});
const mountCard = (...input: Parameters<typeof item>) => mount(createElement(ToastProvider, null, createElement(ReportCard, { item: item(...input), now: AT })));
const button = (host: ParentNode, label: string) => [...host.querySelectorAll("button")].find((candidate) => candidate.textContent?.startsWith(label))!;
const toasts = () => document.querySelector('[role="status"]')?.textContent ?? "";
const press = async (host: ParentNode, label: string) => {
  await click(button(host, label));
  await settle();
};
const openMenu = (host: HTMLElement) => click(host.querySelector('[aria-label="Más opciones para la pregunta de Ana"]')!);

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(async () => {
  await unmountAll();
});

describe("the decision on a reported post", () => {
  it("hides it and closes the reports on the card with one call, and offers to undo that same decision", async () => {
    mocks.decideForumReports.mockResolvedValue({ success: true, decision: TAKEN });
    mocks.undoForumDecision.mockResolvedValue({ success: true });
    const host = await mountCard();

    await press(host, "Ocultar");

    expect(mocks.decideForumReports).toHaveBeenCalledExactlyOnceWith(THREAD, ["p1", "p2"], "hide", "");
    expect(mocks.setForumThreadHidden).not.toHaveBeenCalled();
    expect(toasts()).toContain("Pregunta oculta");

    await press(document, "Deshacer");

    expect(mocks.undoForumDecision).toHaveBeenCalledExactlyOnceWith(THREAD, TAKEN);
    expect(toasts()).toContain("Decisión deshecha");
  });

  it("says the server's reason when the undo is refused", async () => {
    mocks.decideForumReports.mockResolvedValue({ success: true, decision: TAKEN });
    mocks.undoForumDecision.mockResolvedValue({ error: "Ya cambió desde entonces. No se deshizo nada." });
    const host = await mountCard();

    await press(host, "Ocultar");
    await press(document, "Deshacer");

    expect(toasts()).toContain("Ya cambió desde entonces. No se deshizo nada.");
  });

  it("leaves it, or resolves without hiding it", async () => {
    mocks.decideForumReports.mockResolvedValue({ success: true, decision: { ...TAKEN, hidden: false } });
    const host = await mountCard();

    await press(host, "Dejar");
    expect(mocks.decideForumReports).toHaveBeenLastCalledWith(THREAD, ["p1", "p2"], "keep", "");
    expect(toasts()).toContain("Se queda en el foro");

    await openMenu(host);
    await press(host, "Resolver sin ocultar");
    expect(mocks.decideForumReports).toHaveBeenLastCalledWith(THREAD, ["p1", "p2"], "solve", "");
    expect(toasts()).toContain("Reportes resueltos");
  });

  it("does not claim a hiding somebody else did", async () => {
    mocks.decideForumReports.mockResolvedValue({ success: true, decision: { ...TAKEN, hidden: false } });
    const host = await mountCard();

    await press(host, "Ocultar");

    expect(toasts()).toContain("Reportes resueltos. Ya estaba oculta");
  });

  it("sends the note for the team with whichever decision", async () => {
    mocks.decideForumReports.mockResolvedValue({ success: true, decision: TAKEN });
    const host = await mountCard({ kind: "reply", id: "r1" });

    expect(host.querySelector("textarea")).toBeNull();

    await click(host.querySelector('[aria-label="Más opciones para la respuesta de Ana"]')!);
    await press(host, "Nota para el equipo");
    expect(document.activeElement).toBe(host.querySelector("textarea"));

    await typeInto(host.querySelector("textarea")!, "Reincide");
    await press(host, "Ocultar");

    expect(mocks.decideForumReports).toHaveBeenCalledWith({ kind: "reply", id: "r1" }, ["p1", "p2"], "hide", "Reincide");
    expect(toasts()).toContain("Respuesta oculta");
  });

  it("keeps an error with the card, and no toast", async () => {
    mocks.decideForumReports.mockResolvedValue({ error: "Otra persona ya cerró este reporte." });
    const host = await mountCard();

    await press(host, "Ocultar");

    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Otra persona ya cerró este reporte.");
    expect(toasts()).toBe("");
  });

  it("runs once while it is pending", async () => {
    let finish: (value: unknown) => void = () => undefined;
    mocks.decideForumReports.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const host = await mountCard();

    await click(button(host, "Ocultar"));
    await click(button(host, "Dejar"));
    expect(mocks.decideForumReports).toHaveBeenCalledTimes(1);

    finish({ success: true, decision: TAKEN });
    await settle();
  });
});

describe("the other steps of a card", () => {
  it("closes the conversation and undoes that same lock; reopening has no undo", async () => {
    mocks.setForumThreadLocked.mockResolvedValueOnce({ success: true, at: AT }).mockResolvedValueOnce({ success: true });
    mocks.undoForumThreadLock.mockResolvedValue({ success: true });
    const host = await mountCard();

    await openMenu(host);
    await press(host, "Cerrar conversación");
    expect(mocks.setForumThreadLocked).toHaveBeenCalledWith("t1", true);

    await press(document, "Deshacer");
    expect(mocks.undoForumThreadLock).toHaveBeenCalledWith("t1", AT);
    expect(toasts()).toContain("Conversación reabierta");
    await unmountAll();

    const locked = await mountCard({ locked: true });

    await openMenu(locked);
    await press(locked, "Reabrir conversación");
    expect(mocks.setForumThreadLocked).toHaveBeenLastCalledWith("t1", false);
    expect(button(document, "Deshacer")).toBeUndefined();
  });

  it("asks before suspending, can be cancelled with the focus back, and its undo says the sessions stay closed", async () => {
    mocks.setForumMemberSuspended.mockResolvedValue({ success: true, at: AT });
    mocks.undoForumMemberSuspension.mockResolvedValue({ success: true });
    const host = await mountCard();

    await openMenu(host);
    await press(host, "Suspender a Ana");
    expect(host.querySelector('[role="group"][aria-label="Confirmar: suspender a Ana"]')?.textContent).toContain("se cierran sus sesiones");
    expect(document.activeElement).toBe(button(host, "Cancelar"));

    await press(host, "Cancelar");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Más opciones para la pregunta de Ana");
    expect(mocks.setForumMemberSuspended).not.toHaveBeenCalled();

    await openMenu(host);
    await press(host, "Suspender a Ana");
    await press(host, "Suspender");
    expect(mocks.setForumMemberSuspended).toHaveBeenCalledWith("m1", true);
    expect(toasts()).toContain("Ana ya no entra al foro");

    await press(document, "Deshacer");
    expect(mocks.undoForumMemberSuspension).toHaveBeenCalledWith("m1", AT);
    expect(toasts()).toContain("Cuenta reactivada. Tendrá que iniciar sesión otra vez");
  });

  it("says nothing changed when somebody else got there first", async () => {
    mocks.setForumThreadLocked.mockResolvedValue({ success: true, unchanged: true });
    const host = await mountCard();

    await openMenu(host);
    await press(host, "Cerrar conversación");

    expect(toasts()).toContain("Sin cambios: otra persona ya lo había hecho.");
    expect(button(document, "Deshacer")).toBeUndefined();
  });

  it("closes the menu with Escape and gives the focus back", async () => {
    const host = await mountCard();

    await openMenu(host);
    const link = host.querySelector<HTMLElement>('a[href="/foro/hilo/t1"]')!;
    expect(link.textContent).toContain("Con tu cuenta de estudiante");

    await act(async () => {
      link.focus();
      link.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });

    expect(host.querySelector('a[href="/foro/hilo/t1"]')).toBeNull();
    expect(document.activeElement?.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows a hidden post again from its decision, each kind through its own action", async () => {
    const decision = { status: "RESOLVED", at: AT, by: "Eva", note: null } as const;

    mocks.setForumThreadHidden.mockResolvedValue({ success: true });
    mocks.setForumReplyHidden.mockResolvedValue({ success: true });

    await press(await mountCard({ hidden: true }, decision), "Mostrar");
    expect(mocks.setForumThreadHidden).toHaveBeenCalledWith("t1", false);
    expect(toasts()).toContain("Se ve otra vez en el foro");
    await unmountAll();

    await press(await mountCard({ kind: "reply", id: "r1", hidden: true }, decision), "Mostrar");
    expect(mocks.setForumReplyHidden).toHaveBeenCalledWith("r1", false);
  });
});

describe("the keyboard in the queue", () => {
  let show: (names: string[]) => void;

  function Queue() {
    const [names, setNames] = useState(["a", "b", "c"]);
    const cards = names.map((name) => createElement("article", { key: name, "data-slot": "report-card" }, createElement("button", { "data-decide": "", id: name }, name)));

    useEffect(() => {
      show = setNames;
    }, []);

    return createElement(ReportQueue, null, names.length === 0 ? "Todo al día." : cards);
  }

  it("passes to the card that takes the place of the decided one, and to the queue when it was the last", async () => {
    const host = await mount(createElement(Queue));

    await act(async () => host.querySelector<HTMLElement>("#b")!.focus());
    await act(async () => show(["a", "c"]));
    expect(document.activeElement?.id).toBe("c");
    await act(async () => show(["a"]));
    expect(document.activeElement?.id).toBe("a");
    await act(async () => show([]));
    expect(document.activeElement?.textContent).toBe("Todo al día.");
  });

  it("leaves alone who was somewhere else", async () => {
    await mount(createElement(Queue));

    await act(async () => show(["a"]));
    expect(document.activeElement).toBe(document.body);
  });
});
