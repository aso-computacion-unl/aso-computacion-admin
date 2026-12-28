// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { routerMock, createThreadMock, similarMock } = vi.hoisted(() => ({
  routerMock: { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() },
  createThreadMock: vi.fn(),
  similarMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => routerMock }));
vi.mock("@/interface/forum/forum-posting", () => ({ createForumThread: createThreadMock, signOutOfForum: vi.fn() }));
vi.mock("@/interface/forum/forum-similar", () => ({ findSimilarThreads: similarMock }));

import { NewThreadForm } from "../../../../app/foro/_components/new-thread-form";
import { click, mount, settle, typeInto, unmountAll } from "@/tests/support/dom";

const CATEGORIES = [
  { slug: "programacion", name: "Programación" },
  { slug: "materias", name: "Materias" },
];

const field = <T extends HTMLElement>(host: HTMLElement, selector: string) => host.querySelector<T>(selector)!;
const submitButton = (host: HTMLElement) => field<HTMLButtonElement>(host, 'button[type="submit"]');
const sentForm = (mock: ReturnType<typeof vi.fn>): Record<string, string> => Object.fromEntries((mock.mock.calls.at(-1)![2] as FormData).entries() as Iterable<[string, string]>);

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  similarMock.mockResolvedValue([]);
});

afterEach(async () => {
  await unmountAll();
});

describe("the new-thread form", () => {
  async function filledForm() {
    const host = await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", memberId: "m1" }));

    await typeInto(field(host, 'input[name="title"]'), "¿Cómo depuro un use-after-free?");
    await typeInto(field(host, 'textarea[name="body"]'), "Tengo un **use-after-free**.");

    return host;
  }

  it("labels its fields and offers the formatting toolbar, a preview and a way back", async () => {
    const host = await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", memberId: "m1" }));

    expect(host.querySelector("label[for]")?.textContent).toBe("Título");
    expect(host.textContent).toContain("Detalles");
    expect([...host.querySelectorAll('[role="toolbar"] button')].map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual([
      "Negrita",
      "Cursiva",
      "Código en línea",
      "Bloque de código",
      "Lista",
      "Enlace",
      "Vista previa",
    ]);
    expect(host.querySelector('a[href="/foro?categoria=programacion"]')?.textContent).toBe("Cancelar");
  });

  it("previews the Markdown while typing, once asked to", async () => {
    const host = await filledForm();
    const toggle = [...host.querySelectorAll("button")].find((button) => button.textContent === "Vista previa")!;

    expect(host.querySelector("strong")).toBeNull();
    await click(toggle);

    const preview = host.querySelector('section[aria-label="Vista previa"]')!;

    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(preview.querySelector("strong")?.textContent).toBe("use-after-free");
    await typeInto(field(host, 'textarea[name="body"]'), "Ahora en *cursiva*.");
    expect(preview.querySelector("em")?.textContent).toBe("cursiva");
  });

  it("publishes in the category chosen in the form, which starts at the one of the address and is kept with the draft", async () => {
    createThreadMock.mockResolvedValue({ error: "x" });
    const host = await filledForm();
    const chosen = (form: HTMLElement) => form.querySelector<HTMLInputElement>('input[name="category"]:checked')!.value;

    expect(chosen(host)).toBe("programacion");
    await click(field(host, 'input[name="category"][value="materias"]'));
    await click(submitButton(host));
    await settle();

    expect(createThreadMock.mock.calls[0]![0]).toBe("materias");
    // The action refuses a field it does not know.
    expect(Object.keys(sentForm(createThreadMock))).toEqual(["title", "body"]);

    await unmountAll();
    expect(chosen(await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", memberId: "m1" })))).toBe("materias");
  });

  it("starts with what was typed to search, unless a draft was waiting", async () => {
    const element = () => createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", initialTitle: "matriz inversa", memberId: "m1" });
    const title = (host: HTMLElement) => field<HTMLInputElement>(host, 'input[name="title"]').value;

    expect(title(await mount(element()))).toBe("matriz inversa");
    await unmountAll();
    await filledForm();
    await unmountAll();
    expect(title(await mount(element()))).toBe("¿Cómo depuro un use-after-free?");
  });

  it("shows the questions that look like the one being written, asked once per pause, and never an answer that comes late", async () => {
    vi.useFakeTimers();
    try {
      const late = Promise.withResolvers<unknown[]>();
      const host = await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", memberId: "m1" }));
      const title = field<HTMLInputElement>(host, 'input[name="title"]');
      const pause = () => act(async () => void (await vi.advanceTimersByTimeAsync(400)));

      similarMock.mockReturnValueOnce(late.promise);
      await typeInto(title, "mat");
      await typeInto(title, "matriz");
      await pause();
      expect(similarMock.mock.calls).toEqual([["matriz"]]);

      similarMock.mockResolvedValueOnce([{ id: "t9", title: "¿Cómo invierto una matriz?", replyCount: 1, solved: false }]);
      await typeInto(title, "matriz inversa");
      await pause();
      await act(async () => late.resolve([{ id: "t1", title: "Tarde", replyCount: 0, solved: true }]));

      const links = [...host.querySelectorAll('[aria-live="polite"] a')];

      expect(links.map((link) => [link.getAttribute("href"), link.textContent])).toEqual([["/foro/hilo/t9", "¿Cómo invierto una matriz? 1 respuesta"]]);

      similarMock.mockRejectedValueOnce(new Error("network"));
      await typeInto(title, "otra cosa");
      await pause();
      expect(host.textContent).not.toContain("Ya preguntaron algo parecido");
    } finally {
      vi.useRealTimers();
    }
  });

  it("publishes through the existing action with the category, the title and the body, then opens the new thread", async () => {
    createThreadMock.mockResolvedValue({ success: true, id: "thread-9" });
    const host = await filledForm();

    await click(submitButton(host));
    await settle();

    expect(createThreadMock).toHaveBeenCalledOnce();
    expect(createThreadMock.mock.calls[0]![0]).toBe("programacion");
    expect(sentForm(createThreadMock)).toEqual({ title: "¿Cómo depuro un use-after-free?", body: "Tengo un **use-after-free**." });
    expect(routerMock.push).toHaveBeenCalledWith("/foro/hilo/thread-9");
    expect(submitButton(host).textContent).toBe("Publicando…");
  });

  it("shows a field error on the field, marks it invalid and keeps what was typed", async () => {
    createThreadMock.mockResolvedValue({ fieldErrors: { title: "El título es obligatorio y admite hasta 120 caracteres." } });
    const host = await filledForm();

    await click(submitButton(host));
    await settle();

    const title = field<HTMLInputElement>(host, 'input[name="title"]');

    expect(title.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(title.getAttribute("aria-describedby")!)?.textContent).toContain("obligatorio");
    expect(title.value).toBe("¿Cómo depuro un use-after-free?");
    expect(document.activeElement).toBe(title);
    expect(field<HTMLTextAreaElement>(host, 'textarea[name="body"]').value).toBe("Tengo un **use-after-free**.");
    expect(routerMock.push).not.toHaveBeenCalled();
  });

  it.each([
    ["a suspended member", { error: "Tu cuenta no puede participar en el foro." }, "Tu cuenta no puede participar en el foro."],
    ["a member posting too fast", { error: "Estás publicando muy rápido: el límite es de 3 publicaciones por minuto. Puedes volver a intentarlo en 1 minuto." }, "Puedes volver a intentarlo en 1 minuto."],
  ])("announces the refusal of %s as an alert with a way back", async (_label, result, expected) => {
    createThreadMock.mockResolvedValue(result);
    const host = await filledForm();

    await click(submitButton(host));
    await settle();

    const alert = field(host, '[role="alert"]');

    expect(alert.textContent).toContain(expected);
    expect(alert.querySelector('a[href="/foro"]')?.textContent).toBe("Volver al foro");
    expect(field<HTMLTextAreaElement>(host, 'textarea[name="body"]').value).not.toBe("");
  });

  describe("when the session ended while writing (D5)", () => {
    const EXPIRED = { error: "Inicia sesión para participar en el foro.", sessionExpired: true };

    it("keeps the text and offers a sign-in that comes back to this same page", async () => {
      createThreadMock.mockResolvedValue(EXPIRED);
      const host = await filledForm();

      await click(submitButton(host));
      await settle();

      const alert = field(host, '[role="alert"]');

      expect(alert.textContent).toContain("Inicia sesión para participar en el foro.");
      expect(alert.querySelector('a[href="/foro?next=%2Fforo%2Fc%2Fprogramacion%2Fnuevo"]')?.textContent).toBe("Iniciar sesión");
      expect(alert.querySelector('a[href="/foro"]')).toBeNull();
      expect(field<HTMLInputElement>(host, 'input[name="title"]').value).toBe("¿Cómo depuro un use-after-free?");
      expect(field<HTMLTextAreaElement>(host, 'textarea[name="body"]').value).toBe("Tengo un **use-after-free**.");
    });

    it("gives the title and the text back when the page is opened again after signing in", async () => {
      createThreadMock.mockResolvedValue(EXPIRED);
      await click(submitButton(await filledForm()));
      await settle();
      await unmountAll();

      const again = await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", memberId: "m1" }));

      expect(field<HTMLInputElement>(again, 'input[name="title"]').value).toBe("¿Cómo depuro un use-after-free?");
      expect(field<HTMLTextAreaElement>(again, 'textarea[name="body"]').value).toBe("Tengo un **use-after-free**.");
    });

    it("gives the draft back only to the member who typed it", async () => {
      await filledForm();
      await unmountAll();

      const other = await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", memberId: "m2" }));

      expect(field<HTMLInputElement>(other, 'input[name="title"]').value).toBe("");
      expect(field<HTMLTextAreaElement>(other, 'textarea[name="body"]').value).toBe("");
      expect(window.sessionStorage.length).toBe(0);
    });

    it("keeps one draft per category, and only for this tab", async () => {
      await filledForm();
      await unmountAll();

      const other = await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "materias", memberId: "m1" }));

      expect(field<HTMLInputElement>(other, 'input[name="title"]').value).toBe("");
    });

    it("forgets the draft once the thread is published", async () => {
      createThreadMock.mockResolvedValueOnce({ success: true, id: "thread-9" });
      await click(submitButton(await filledForm()));
      await settle();
      await unmountAll();

      const again = await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", memberId: "m1" }));

      expect(field<HTMLInputElement>(again, 'input[name="title"]').value).toBe("");
      expect(window.sessionStorage.length).toBe(0);
    });
  });

  it("turns a rejected call into an error message instead of crashing", async () => {
    createThreadMock.mockRejectedValue(new Error("network"));
    const host = await filledForm();

    await click(submitButton(host));
    await settle();

    expect(field(host, '[role="alert"]').textContent).toContain("Ocurrió un error inesperado.");
  });

  it("does not submit twice while the first call is pending", async () => {
    let resolve!: (value: unknown) => void;
    createThreadMock.mockReturnValue(new Promise((done) => (resolve = done)));
    const host = await filledForm();

    await click(submitButton(host));
    await click(submitButton(host));

    expect(createThreadMock).toHaveBeenCalledOnce();
    resolve({ error: "x" });
    await settle();
  });

  it("formats the selection with the toolbar", async () => {
    const host = await mount(createElement(NewThreadForm, { categories: CATEGORIES, categorySlug: "programacion", memberId: "m1" }));
    const body = field<HTMLTextAreaElement>(host, 'textarea[name="body"]');

    await typeInto(body, "Hola mundo");
    body.setSelectionRange(5, 10);
    await click(host.querySelector('button[aria-label="Negrita"]')!);

    expect(body.value).toBe("Hola **mundo**");
  });
});
