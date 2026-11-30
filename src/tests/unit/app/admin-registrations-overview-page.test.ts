import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock } = vi.hoisted(() => ({ cookiesMock: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: cookiesMock }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
  useRouter: () => ({ refresh: vi.fn() }),
}));

// The arrival has its own test (admin-registration-form.test.ts); here it only shows where the page puts it.
vi.mock("../../../../app/admin/registrations/_components/registration-saved-arrival", async () => {
  const { createElement } = await import("react");

  return { RegistrationSavedArrival: ({ message, path }: { message: string; path: string }) => createElement("span", { "data-arrival": `${message} ${path}` }) };
});

import RegistrationsPage, { dynamic } from "../../../../app/admin/registrations/page";
import { cookieJar } from "@/tests/support/action-policy";
import { signInAs } from "@/tests/support/test-auth";
import { addTestEvent, testEventRegistration } from "@/tests/support/test-event-registration";

const render = async (evento?: string | string[], guardada?: string, cuando?: string) =>
  renderToStaticMarkup(await RegistrationsPage({ searchParams: Promise.resolve({ evento, guardada, cuando }) }));

/** The «Próximos» / «Pasados» tab: its link, with its markup up to the closing tag. */
const tabOf = (html: string, href: string) => html.match(new RegExp(`<a [^>]*href="${href.replace("?", "\\?")}"[^>]*>(?:(?!</a>).)*</a>`))?.[0] ?? "";

function register(eventId: string, count: number, name = "Persona Privada") {
  for (let index = 0; index < count; index += 1) {
    testEventRegistration.registrations.seed({ id: `${eventId}-${index}`, eventId, mode: "open", name: `${name} ${index}`, email: `privada${index}@example.com`, career: "Computación", semester: 3, createdAt: new Date() });
  }
}

/** The link that selects an event in the list, with its markup up to the closing tag. */
const linkOf = (html: string, id: string) => html.match(new RegExp(`<a [^>]*href="/admin/registrations\\?evento=${id}"[^>]*>`))?.[0] ?? "";

beforeEach(async () => {
  vi.stubEnv("ADMIN_SECRET", "test-secret-test-secret-test-secret-1234");
  cookieJar(cookiesMock, await signInAs("EDITOR"));
});

describe("the registrations screen: the events", () => {
  it("is never cached", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("sends a visitor without a session to the login", async () => {
    cookieJar(cookiesMock, undefined);

    await expect(render()).rejects.toThrow("REDIRECT /login");
  });

  it("says there is nothing yet, and points to creating a registration, when no event takes registrations", async () => {
    await addTestEvent({ registrationMode: "none" });

    const html = await render();

    expect(html).toContain("Ningún evento pide inscripción todavía.");
    expect(html).not.toContain("al editar un evento");
    expect(html.match(/href="\/admin\/registrations\/new"/g)).toHaveLength(2);
    expect(html).not.toContain("<table");
  });

  it("offers «Crear inscripción» in its header", async () => {
    await addTestEvent({ title: "Taller", date: "2099-12-01" });

    const html = await render();

    const header = html.slice(html.indexOf('data-slot="page-header"'), html.indexOf("</header>"));

    expect(header).toMatch(/<a [^>]*href="\/admin\/registrations\/new"[^>]*>(?:(?!<\/a>).)*Crear inscripción<\/a>/);
  });

  it("counts upcoming events, people and past events in its status line", async () => {
    const proximo = await addTestEvent({ title: "Taller de Git", date: "2099-11-28", registrationCapacity: 60 });
    const lleno = await addTestEvent({ title: "Hackathon", date: "2099-12-10", registrationCapacity: 1 });
    const pasado = await addTestEvent({ title: "Charla antigua", date: "2020-05-10", registrationCapacity: 2 });
    register(proximo.id, 48);
    register(lleno.id, 1);
    register(pasado.id, 2);

    expect(await render()).toContain("2 próximos · 51 inscritos · 1 pasado");
  });

  it("lists only the upcoming events by default, each a real link that selects it, with date, seats and state", async () => {
    const proximo = await addTestEvent({ title: "Taller de Git", date: "2099-11-28", registrationCapacity: 60, registrationMode: "unl" });
    const pasado = await addTestEvent({ title: "Charla antigua", date: "2020-05-10", registrationCapacity: 2 });
    const lleno = await addTestEvent({ title: "Hackathon", date: "2099-12-10", registrationCapacity: 1 });
    register(proximo.id, 48);
    register(pasado.id, 2);
    register(lleno.id, 1);

    const html = await render();

    expect(html.indexOf("Taller de Git")).toBeLessThan(html.indexOf("Hackathon"));
    expect(html).toContain("28 nov 2099");
    expect(html).toContain("48 / 60");
    expect(html).toContain("Abierta");
    expect(html).toContain("Sin cupos");
    for (const event of [proximo, lleno]) expect(linkOf(html, event.id)).not.toBe("");
    expect(linkOf(html, pasado.id)).toBe("");
    expect(html).not.toContain("Charla antigua");
    expect(html).toMatch(/<a [^>]*href="\/admin\/registrations\?cuando=pasados"[^>]*>Ver 1 evento pasado/);
  });

  it("offers Próximos and Pasados as links with their counts, the active one marked", async () => {
    await addTestEvent({ title: "Taller de Git", date: "2099-11-28" });
    await addTestEvent({ title: "Hackathon", date: "2099-12-10" });
    await addTestEvent({ title: "Charla antigua", date: "2020-05-10" });

    const html = await render();
    const proximos = tabOf(html, "/admin/registrations");
    const pasados = tabOf(html, "/admin/registrations?cuando=pasados");

    expect(proximos).toMatch(/Próximos.*>2</);
    expect(proximos).toContain('aria-current="true"');
    expect(pasados).toMatch(/Pasados.*>1</);
    expect(pasados).not.toContain("aria-current");
  });

  it("lists only the past events with ?cuando=pasados, and selects the most recent", async () => {
    const proximo = await addTestEvent({ title: "Taller de Git", date: "2099-11-28" });
    const pasado = await addTestEvent({ title: "Charla antigua", date: "2020-05-10", registrationCapacity: 2 });
    register(pasado.id, 2, "De Pasado");

    const html = await render(undefined, undefined, "pasados");

    expect(tabOf(html, "/admin/registrations?cuando=pasados")).toContain('aria-current="true"');
    expect(tabOf(html, "/admin/registrations")).not.toContain("aria-current");
    expect(linkOf(html, pasado.id)).toContain('aria-current="true"');
    expect(linkOf(html, proximo.id)).toBe("");
    expect(html).toContain("Cerrada");
    expect(html).toContain("De Pasado 0");
  });

  it("activates Pasados when the chosen event is a past one", async () => {
    await addTestEvent({ title: "Taller de Git", date: "2099-11-28" });
    const pasado = await addTestEvent({ title: "Charla antigua", date: "2020-05-10" });

    const html = await render(pasado.id);

    expect(tabOf(html, "/admin/registrations?cuando=pasados")).toContain('aria-current="true"');
    expect(html).not.toContain("Taller de Git");
  });

  it("keeps the chosen upcoming event in view even when the link also asks for the past ones", async () => {
    const proximo = await addTestEvent({ title: "Taller de Git", date: "2099-11-28" });
    const pasado = await addTestEvent({ title: "Charla antigua", date: "2020-05-10" });

    const html = await render(proximo.id, undefined, "pasados");

    expect(tabOf(html, "/admin/registrations")).toContain('aria-current="true"');
    expect(linkOf(html, proximo.id)).toContain('aria-current="true"');
    expect(linkOf(html, pasado.id)).toBe("");
  });

  it("filters the list by month when it spans two months or more", async () => {
    await addTestEvent({ title: "Taller de Git", date: "2099-11-28" });
    await addTestEvent({ title: "Hackathon", date: "2099-12-10" });
    await addTestEvent({ title: "Charla", date: "2099-12-12" });

    const html = await render();

    expect(html).toMatch(/<label [^>]*>Mes<\/label>/);
    expect(html).toContain(">Todos los meses</option>");
    expect(html).toContain(">Noviembre · 1</option>");
    expect(html).toContain(">Diciembre · 2</option>");
  });

  it("has no month filter when the list is one month", async () => {
    await addTestEvent({ title: "Hackathon", date: "2099-12-10" });
    await addTestEvent({ title: "Charla", date: "2099-12-12" });

    const html = await render();

    expect(html).not.toContain("<select");
    expect(html).not.toContain("Todos los meses");
  });

  it("shows an event without limit, and says why an event that is not public is not on the site", async () => {
    const libre = await addTestEvent({ title: "Charla abierta", date: "2099-12-01" });
    await addTestEvent({ title: "En preparación", date: "2099-12-02", isPublished: false });
    register(libre.id, 7);

    const html = await render();

    expect(html).toContain("7 · sin límite");
    expect(html).toContain("Borrador: no está en el sitio");
    expect(html.match(/no está en el sitio/g)).toHaveLength(1);
  });

  it("says in words what the seats mean for a screen reader", async () => {
    const limitado = await addTestEvent({ title: "Con tope", date: "2099-12-01", registrationCapacity: 40 });
    const libre = await addTestEvent({ title: "Sin tope", date: "2099-12-02" });
    register(limitado.id, 12);
    register(libre.id, 1);

    const html = await render();

    expect(html).toContain('<span aria-hidden="true">12 / 40</span><span class="sr-only">12 de 40</span>');
    expect(html).toContain('<span class="sr-only">1, sin límite</span>');
  });
});

describe("the registrations screen: which event is selected", () => {
  it("selects the nearest upcoming event that is open, and shows its people", async () => {
    const lleno = await addTestEvent({ title: "Ya lleno", date: "2099-11-01", registrationCapacity: 1 });
    const abierto = await addTestEvent({ title: "El abierto", date: "2099-12-01" });
    const lejano = await addTestEvent({ title: "El lejano", date: "2099-12-20" });
    register(lleno.id, 1, "De Lleno");
    register(abierto.id, 2, "De Abierto");
    register(lejano.id, 1, "De Lejano");

    const html = await render();

    expect(linkOf(html, abierto.id)).toContain('aria-current="true"');
    expect(linkOf(html, lleno.id)).not.toContain("aria-current");
    expect(linkOf(html, lejano.id)).not.toContain("aria-current");
    expect(html).toContain("De Abierto 0");
    expect(html).not.toMatch(/De Lleno|De Lejano/);
  });

  it("selects the first of the list when none is open", async () => {
    const primero = await addTestEvent({ title: "Primero", date: "2099-11-01", registrationCapacity: 1 });
    const segundo = await addTestEvent({ title: "Segundo", date: "2099-12-01", registrationCapacity: 1 });
    register(primero.id, 1, "De Primero");
    register(segundo.id, 1, "De Segundo");

    const html = await render();

    expect(linkOf(html, primero.id)).toContain('aria-current="true"');
    expect(html).toContain("De Primero 0");
    expect(html).not.toContain("De Segundo");
  });

  it("selects the event in ?evento=, even a past one", async () => {
    const proximo = await addTestEvent({ title: "Próximo", date: "2099-11-01" });
    const pasado = await addTestEvent({ title: "Pasado", date: "2020-05-10" });
    register(proximo.id, 1, "De Próximo");
    register(pasado.id, 1, "De Pasado");

    const html = await render(pasado.id);

    expect(linkOf(html, pasado.id)).toContain('aria-current="true"');
    expect(linkOf(html, proximo.id)).not.toContain("aria-current");
    expect(html).toContain("De Pasado 0");
    expect(html).not.toContain("De Próximo");
  });

  it("falls back to the default when ?evento= names no event that takes registrations", async () => {
    const abierto = await addTestEvent({ title: "El abierto", date: "2099-12-01" });
    const sin = await addTestEvent({ title: "Sin inscripción", registrationMode: "none" });
    register(abierto.id, 1, "De Abierto");

    for (const evento of ["no-existe", sin.id, ["a", "b"], ""]) {
      const html = await render(evento);

      expect(linkOf(html, abierto.id), String(evento)).toContain('aria-current="true"');
      expect(html).toContain("De Abierto 0");
    }
  });

  it("links the selected event to the screen that configures its registration", async () => {
    const evento = await addTestEvent({ title: "Taller", date: "2099-12-01" });

    const html = await render(evento.id);

    expect(html).toMatch(new RegExp(`<a [^>]*href="/admin/registrations/${evento.id}/edit"[^>]*>(?:<svg(?:(?!</svg>).)*</svg>)?Configurar inscripción</a>`));
  });

  it("confirms a registration just created only when the flag says so", async () => {
    const evento = await addTestEvent({ title: "Taller", date: "2099-12-01" });

    expect(await render(evento.id, "1")).toContain(`data-arrival="Inscripción creada. /admin/registrations?evento=${evento.id}"`);
    expect(await render(evento.id)).not.toContain("data-arrival");
  });

  it("confirms nothing for a flag it does not know: a registration is never turned off (event-kinds S6)", async () => {
    await addTestEvent({ title: "Taller", date: "2099-12-01" });

    expect(await render(undefined, "desactivada")).not.toContain("data-arrival");
    expect(await render(undefined, "otra")).not.toContain("data-arrival");
  });

  it("on a phone shows the list first, and the people with a way back once an event is chosen", async () => {
    const evento = await addTestEvent({ title: "Taller", date: "2099-12-01" });

    const list = await render();
    const people = await render(evento.id);

    // Both panes are always in the page; below `xl` only one shows.
    expect(list).toMatch(/data-pane="people"[^>]*max-xl:hidden/);
    expect(list).not.toMatch(/data-pane="events"[^>]*max-xl:hidden/);
    expect(people).toMatch(/data-pane="events"[^>]*max-xl:hidden/);
    expect(people).not.toMatch(/data-pane="people"[^>]*max-xl:hidden/);
    expect(people).toMatch(/<a [^>]*href="\/admin\/registrations"[^>]*>← Eventos<\/a>/);
  });
});
