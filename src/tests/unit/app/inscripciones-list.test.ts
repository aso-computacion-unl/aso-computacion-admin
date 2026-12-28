import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { memberMock } = vi.hoisted(() => ({ memberMock: vi.fn() }));

vi.mock("@/interface/forum/require-forum-member", () => ({ getForumMember: memberMock }));

import { makeForumMember } from "@/tests/fakes/in-memory-forum";
import { addTestEvent, testEventRegistration } from "@/tests/support/test-event-registration";
import { testForum } from "@/tests/support/test-forum";

import RegistrationsListPage, { metadata } from "../../../../app/inscripciones/page";

const render = async (query: { error?: string | string[] } = {}) => renderToStaticMarkup(await RegistrationsListPage({ searchParams: Promise.resolve(query) }));
const rows = (html: string) => html.match(/<li class="ins-row"[\s\S]*?<\/li>/g) ?? [];
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const headings = (html: string) => [...html.matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/g)].map((match) => `h${match[1]} ${text(match[2]!)}`);
const section = (html: string, name: string) => (html.match(/<section[\s\S]*?<\/section>/g) ?? []).find((part) => part.includes(name)) ?? "";

function seedRegistration(eventId: string, id: string, over: { mode?: "unl" | "open"; name?: string; email?: string } = {}) {
  testEventRegistration.registrations.seed({ id, eventId, mode: "unl", name: "Ana", email: `${id}@unl.edu.ec`, career: null, semester: null, createdAt: new Date(), ...over });
}

beforeEach(() => {
  vi.clearAllMocks();
  memberMock.mockResolvedValue(null);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("D8: /inscripciones is a public list of the upcoming events", () => {
  it("is titled Inscripciones (with the site name, as its own segment gets no template) and has one h1", async () => {
    expect(metadata.title).toEqual({ absolute: "Inscripciones — ASO Computación" });

    await addTestEvent({ title: "Taller de Docker" });
    expect(headings(await render()).filter((heading) => heading.startsWith("h1"))).toEqual(["h1 ¿A cuál vienes?"]);
  });

  it("needs no session: it renders for a visitor with no cookies, with no greeting and no sign-in in the page", async () => {
    await addTestEvent({ title: "Taller de Docker", registrationMode: "unl" });

    const html = await render();

    expect(html).toContain("Taller de Docker");
    expect(html).not.toContain("auth/google");
    expect(html).not.toContain("Hola");
  });

  it("lists the UNL events and the open-form events alike, each with one link to its page, which owns the sign-in", async () => {
    const unl = await addTestEvent({ title: "Taller de Docker", registrationMode: "unl", date: "2099-11-28" });
    const open = await addTestEvent({ title: "Charla abierta", registrationMode: "open", date: "2099-12-05" });

    const html = await render();
    const [first, second] = rows(html);

    expect(rows(html)).toHaveLength(2);
    expect(first!.match(/<a /g)).toHaveLength(1);
    expect(first).toMatch(new RegExp(`<a [^>]*href="/inscripciones/${unl.slug}"[^>]*>Conseguir entrada<span class="sr-only">: Taller de Docker`));
    expect(second).toMatch(new RegExp(`<a [^>]*href="/inscripciones/${open.slug}"[^>]*>Conseguir entrada`));
  });

  it("puts the soonest first and the undated last", async () => {
    await addTestEvent({ title: "Hackathon", date: "2099-12-15" });
    await addTestEvent({ title: "Meetup sin fecha", date: null });
    await addTestEvent({ title: "Taller de Docker", date: "2099-11-28" });

    const names = rows(await render()).map(text);

    expect(names[0]).toContain("Taller de Docker");
    expect(names[1]).toContain("Hackathon");
    expect(names[2]).toContain("Meetup sin fecha");
    expect(names[2]).toContain("Fecha por definir");
  });

  it("says the date, in full for a screen reader, the day and hour, and the seats left live", async () => {
    const taller = await addTestEvent({ title: "Taller de Docker", registrationMode: "unl", registrationCapacity: 30, date: "2099-11-28", hora: "09:00 - 11:00" });
    seedRegistration(taller.id, "r1");
    const casi = await addTestEvent({ title: "Casi lleno", registrationCapacity: 2, date: "2099-12-01" });
    seedRegistration(casi.id, "r2", { mode: "open" });
    await addTestEvent({ title: "Sin límite", date: "2099-12-02" });

    const [first, second, third] = rows(await render());

    expect(first).toContain('<time class="sr-only" dateTime="2099-11-28">sábado 28 de noviembre de 2099</time>');
    expect(first).toContain('<span aria-hidden="true">28</span><small aria-hidden="true">nov</small>');
    expect(text(first!)).toContain("Sábado, 09:00 - 11:00. Quedan 29 cupos");
    expect(second).toContain("Queda 1 cupo");
    expect(third).toContain("Sin límite de cupos");
  });

  it("offers a free-entry event as something to read, not a ticket to get", async () => {
    await addTestEvent({ title: "Tarde de juegos", registrationMode: "none" });

    const [row] = rows(await render());

    expect(row).toContain("Entrada libre");
    expect(row).toContain("Ver detalles");
    expect(row).not.toContain("Conseguir entrada");
  });

  it("keeps the full and the closed ones last, apart, saying why and without offering a ticket", async () => {
    const lleno = await addTestEvent({ title: "Taller lleno", registrationCapacity: 1, date: "2099-11-01" });
    seedRegistration(lleno.id, "r1", { mode: "open" });
    await addTestEvent({ title: "Plazo vencido", date: "2099-11-02", registrationDeadline: new Date("2020-01-01T00:00:00Z") });
    await addTestEvent({ title: "Abierto", date: "2099-12-28" });

    const html = await render();
    const over = section(html, "Entradas agotadas o cerradas");

    expect(rows(html).map(text).join()).not.toMatch(/Taller lleno|Plazo vencido/);
    expect(html.indexOf("Abierto")).toBeLessThan(html.indexOf(over));
    expect(text(over)).toMatch(/Taller lleno.*Se llenó.*Plazo vencido.*Inscripciones cerradas/);
    expect(over).toContain('href="/inscripciones/taller-lleno"');
    expect(over).not.toContain("Conseguir entrada");
  });

  it("leaves out what is over and what is not public", async () => {
    await addTestEvent({ title: "Taller que ya pasó", date: "2020-01-10" });
    await addTestEvent({ title: "Borrador", isPublished: false });

    const html = await render();

    expect(html).not.toMatch(/ya pasó|Borrador/);
  });

  it("lists more than five events: the page shows them all, with no filter", async () => {
    for (let day = 1; day <= 7; day += 1) await addTestEvent({ title: `Evento ${day}`, date: `2099-12-${String(day).padStart(2, "0")}` });

    const html = await render();

    expect(rows(html)).toHaveLength(7);
    expect(html).not.toContain("<button");
  });

  it("says so while there is nothing to join", async () => {
    const html = await render();

    expect(headings(html)[0]).toBe("h1 No hay inscripciones abiertas.");
    expect(rows(html)).toHaveLength(0);
    expect(html).not.toContain('href="/inscripciones/');
  });

  it("sends an idea to the forum, the only way there from the page", async () => {
    const html = await render();

    expect(html.match(/href="\/foro[^"]*"/g)).toEqual(['href="/foro"']);
    expect(html).toContain("Proponer una actividad");
  });
});

describe("signed in, the person's own tickets come first", () => {
  const EMAIL = "maria.cuenca@unl.edu.ec";

  beforeEach(() => {
    testForum.members.members.set("m1", makeForumMember({ id: "m1", email: EMAIL, displayName: "María Cuenca" }));
    memberMock.mockResolvedValue({ memberId: "m1", sessionId: "s1", displayName: "María Cuenca" });
  });

  it("greets by the first name, and says nothing about tickets to who has none", async () => {
    await addTestEvent({ title: "Taller de Docker" });

    const html = await render();

    expect(headings(html).slice(0, 2)).toEqual(["h1 Hola, María.", "h2 ¿A cuál vienes?"]);
    expect(html).not.toContain("Tus entradas");
  });

  it("shows the nearest ticket, then the others, and leaves those events out of the list", async () => {
    const lejos = await addTestEvent({ title: "Hackathon", date: "2099-12-15" });
    const cerca = await addTestEvent({ title: "Taller de Docker", date: "2099-11-28", hora: "09:00" });
    await addTestEvent({ title: "Charla", date: "2099-11-20" });
    seedRegistration(lejos.id, "r1", { email: EMAIL, name: "María Cuenca" });
    seedRegistration(cerca.id, "r2", { email: EMAIL, name: "María Cuenca" });

    const html = await render();
    const mine = section(html, "Tus entradas");

    expect(headings(html).slice(0, 4)).toEqual(["h1 Hola, María.", "h2 Taller de Docker", "h2 También tienes", "h2 ¿A cuál más vienes?"]);
    expect(text(mine)).toContain("Entrada a nombre de María Cuenca");
    expect(mine).toContain('href="/inscripciones/taller-de-docker"');
    expect(mine).toContain('href="/inscripciones/hackathon"');
    expect(mine).toContain("/api/public/events/taller-de-docker/calendar.ics");
    expect(rows(html).map(text)).toEqual([expect.stringContaining("Charla")]);
  });

  it("never shows another person's ticket, nor the email, career or cycle of their own", async () => {
    const taller = await addTestEvent({ title: "Taller de Docker" });
    testEventRegistration.registrations.seed({ id: "r1", eventId: taller.id, mode: "open", name: "María Cuenca", email: EMAIL, career: "Computación aplicada", semester: 7, createdAt: new Date() });
    const ajeno = await addTestEvent({ title: "De otra persona" });
    seedRegistration(ajeno.id, "r2", { name: "Luis" });

    const html = await render();

    expect(section(html, "Tus entradas")).not.toContain("De otra persona");
    expect(html).not.toMatch(/Luis|Computación aplicada|maria\.cuenca|ciclo/i);
  });

  it("keeps what they already went to at the end", async () => {
    const pasado = await addTestEvent({ title: "Taller pasado", date: "2020-01-10" });
    seedRegistration(pasado.id, "r1", { email: EMAIL });

    const html = await render();

    expect(text(section(html, "Anteriores"))).toContain("Taller pasado");
    expect(html).not.toContain("Tus entradas");
  });
});

describe("S1: a sign-in started from the header comes back to the list", () => {
  it("says why it failed, in registration words", async () => {
    const html = await render({ error: "denied" });

    expect(text(html.match(/<div role="alert"[\s\S]*?<\/div>/)?.[0] ?? "")).toBe("Esa cuenta no puede entrar. Usa tu correo institucional @unl.edu.ec.");
  });

  it("ignores an error code it does not know", async () => {
    expect(await render({ error: "whatever" })).not.toContain('role="alert"');
  });
});
