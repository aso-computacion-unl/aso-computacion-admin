import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { pageMock, coverMock, listMock, ownMock } = vi.hoisted(() => ({ pageMock: vi.fn(), coverMock: vi.fn(), listMock: vi.fn(), ownMock: vi.fn() }));

vi.mock("@/interface/forum/event-registration-read", () => ({ getEventRegistrationPage: pageMock, getEventCover: coverMock, getOpenRegistrationEvents: listMock, getOwnRegistrations: ownMock, getRegistrationAccess: async () => ({ member: null, loginAvailable: false }) }));
vi.mock("@/interface/forum/event-registration", () => ({ registerForEvent: vi.fn() }));
vi.mock("@/interface/event-registration/cancel-registration-action", () => ({ cancelEventRegistration: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/inscripciones/taller-docker",
}));

import EventRegistrationPage from "../../../../app/inscripciones/[slug]/page";
import EventNotFound from "../../../../app/inscripciones/[slug]/not-found";
import RegistrationLayout from "../../../../app/inscripciones/layout";

const event = { slug: "taller-docker", title: "Taller de Docker", description: null, date: "2026-11-20", datePrecision: "day" as const, hora: "15:00", lugar: "Laboratorio 2", para: null, highlights: [] as string[] };
const status = (over: Record<string, unknown> = {}) => ({ event, mode: "unl", state: "open", alreadyRegistered: false, capacity: 30, registered: 0, deadline: null, ...over });
/** `ticketName` is the read's: the name of the member's own registration, whichever way they registered. */
const unl = (member: unknown, over: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({ kind: "unl", member, ticketName: over.alreadyRegistered ? "Ana Pérez" : null, loginAvailable: true, remindersOn: false, calendarHref: "/api/public/events/taller-docker/calendar.ics", status: status(over), ...extra });
const open = (over: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({ kind: "open", siteKey: undefined, ticketName: null, loginAvailable: true, remindersOn: false, calendarHref: "/api/public/events/taller-docker/calendar.ics", status: status({ mode: "open", ...over }), ...extra });
const none = (extra: Record<string, unknown> = {}) => ({ kind: "none", event, calendarHref: "/api/public/events/taller-docker/calendar.ics", ...extra });
const member = { memberId: "m1", sessionId: "s1", displayName: "Ana Pérez", email: "ana.perez@unl.edu.ec" };

const PRIVACY_LINK = /<a [^>]*href="https:\/\/aso-computacion-landing\.pages\.dev\/privacidad\/"[^>]*>Cómo los cuidamos/;

const render = async (query: { error?: string | string[] } = {}) =>
  renderToStaticMarkup(await EventRegistrationPage({ params: Promise.resolve({ slug: "taller-docker" }), searchParams: Promise.resolve(query) }));

/** The ticket office: everything the person can act on. */
const office = (html: string) => html.match(/<section id="cupo"[\s\S]*?<\/section>/)?.[0] ?? "";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const GET = "Conseguir entrada";
const QUIT = "Ya no puedo ir";

beforeEach(() => {
  pageMock.mockReset();
  coverMock.mockReset().mockResolvedValue(null);
  listMock.mockReset().mockResolvedValue([]);
  ownMock.mockReset().mockResolvedValue({ upcoming: [], past: [] });
});

describe("the event registration page", () => {
  it("lives in the layout's column: no landmark of its own and no private container", async () => {
    pageMock.mockResolvedValue(unl(null));

    const html = await render();

    expect(html).not.toContain("<main");
    expect(html).not.toContain("max-w-xl");
    expect(html).not.toContain("p-6");
    expect(html).toContain("Taller de Docker");
  });

  it.each([
    ["a UNL event", () => unl(null)],
    ["a UNL event with a member", () => unl(member)],
    ["an open event", () => open()],
    ["a free-entry event", () => none()],
  ])("shows no forum chrome for %s: no forum link, no back-to-forum row", async (_label, build) => {
    pageMock.mockResolvedValue(build());

    const html = await render();
    const links = [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);

    // The only forum address on the page is the Google sign-in the forum owns.
    expect(links.filter((href) => href?.startsWith("/foro") && !href.startsWith("/foro/auth/google/start"))).toEqual([]);
    expect(html).not.toMatch(/>\s*Foro\s*</);
    expect(html).not.toContain("forum-rail");
    expect(html).not.toContain("data-wide");
  });

  it("asks a visitor to sign in with the forum's one Google button, in the ticket office, coming back to this event", async () => {
    pageMock.mockResolvedValue(unl(null));

    const stub = office(await render());
    const button = stub.match(/<a [^>]*href="\/foro\/auth\/google\/start[^"]*"[^>]*>.*?<\/a>/)?.[0] ?? "";

    expect(button).toContain('href="/foro/auth/google/start?next=%2Finscripciones%2Ftaller-docker"');
    expect(button).toContain("google-button");
    expect(button).toContain("<svg");
    expect(button).toContain("Continuar con Google");
    expect(stub).toContain("Con tu correo @unl.edu.ec.");
  });

  it("keeps the sign-in quiet: one button, no form and no reservation until the visitor is in", async () => {
    pageMock.mockResolvedValue(unl(null));

    const stub = office(await render());

    expect(stub.match(/<a /g)).toHaveLength(1);
    expect(stub).not.toContain("<form");
    expect(stub).not.toContain("<button");
    expect(stub).not.toContain(GET);
  });

  it("tells the event's facts: the date, the day and hour, the place, and the title as the one heading of its level", async () => {
    pageMock.mockResolvedValue(unl(null, { deadline: new Date("2026-11-18T23:00:00Z"), event: { ...event, para: "estudiantes de primer ciclo" } }));

    const html = await render();

    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("<h1>Taller de Docker</h1>");
    expect(html).toContain('<time class="sr-only" dateTime="2026-11-20">viernes 20 de noviembre de 2026</time>');
    expect(html).toContain("<b>Viernes, 15:00</b><span>Laboratorio 2</span>");
    expect(html).toContain("Para estudiantes de primer ciclo");
    expect(text(office(html))).toContain("Cierra el 18 nov 2026, 18:00 (hora de Ecuador)");
  });

  it("leaves out the details the event does not have", async () => {
    pageMock.mockResolvedValue(unl(null, { capacity: null, event: { ...event, hora: null, lugar: null, date: null } }));

    const html = await render();

    expect(html).toContain("Fecha por definir");
    expect(html).not.toContain("ins-when");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("De qué va");
    expect(html).not.toContain("También vienen");
    expect(html).not.toContain("Cierra el");
  });

  it("shows the photo with its own description, the event's description under what one acts on, and its points", async () => {
    coverMock.mockResolvedValue({ url: "https://res.cloudinary.com/aso/image/upload/v1/docker.jpg", alt: "Estudiantes en el laboratorio" });
    pageMock.mockResolvedValue(unl(null, { event: { ...event, description: "Aprende a empaquetar tu app.\nTrae tu laptop.", highlights: ["Imágenes", "Redes"] } }));

    const html = await render();

    expect(html).toMatch(/<img [^>]*alt="Estudiantes en el laboratorio"/);
    expect(html).toMatch(/<p[^>]*data-slot="event-description"[^>]*>Aprende a empaquetar tu app\.\nTrae tu laptop\.<\/p>/);
    expect(html.indexOf("Aprende a empaquetar")).toBeGreaterThan(html.indexOf('id="cupo"'));
    expect(html.match(/<li>/g)).toHaveLength(2);
  });

  it("says the ticket is free and how many are left with a meter, or that there is no limit", async () => {
    pageMock.mockResolvedValue(unl(null, { capacity: 60, registered: 48 }));
    let stub = office(await render());
    expect(text(stub)).toContain("1 entrada Gratis Quedan 12 cupos");
    expect(stub).toContain('<span class="ins-seats" aria-hidden="true"><i style="width:80%"></i></span>');

    pageMock.mockResolvedValue(unl(null, { capacity: 60, registered: 59 }));
    expect(await render()).toContain("Queda 1 cupo");

    pageMock.mockResolvedValue(unl(null, { capacity: null, registered: 48 }));
    stub = office(await render());
    expect(stub).toContain("Sin límite de cupos");
    expect(stub).not.toContain("ins-seats");
  });

  it("offers up to three other events to join, never this one, one the person has, or one that is full", async () => {
    const other = (slug: string, state = "open") => ({ slug, title: slug, date: null, datePrecision: "day", hora: null, lugar: null, state, seatsLeft: null, photo: null });

    pageMock.mockResolvedValue(unl(member));
    ownMock.mockResolvedValue({ upcoming: [{ slug: "mio" }], past: [] });
    listMock.mockResolvedValue([other("taller-docker"), other("mio"), other("lleno", "full"), other("uno"), other("dos"), other("tres"), other("cuatro")]);

    const slugs = [...(await render()).matchAll(/href="\/inscripciones\/([^"]+)"/g)].map((match) => match[1]);

    expect(slugs).toEqual(["uno", "dos", "tres"]);
  });

  it("gives a phone a way down to the ticket office only while there is a ticket to get", async () => {
    for (const build of [() => unl(null), () => unl(member), () => open()]) {
      pageMock.mockResolvedValue(build());
      expect(await render()).toContain('href="#cupo"');
    }
    for (const build of [() => unl(null, { state: "full" }), () => open({ state: "closed" }), () => none(), () => unl(null, {}, { loginAvailable: false }), () => open({}, { captchaMisconfigured: true })]) {
      pageMock.mockResolvedValue(build());
      expect(await render()).not.toContain('href="#cupo"');
    }
  });

  it("offers the one-click ticket to a signed-in member, naming the account and a way to change it", async () => {
    pageMock.mockResolvedValue(unl(member));

    const stub = office(await render());

    expect(stub).toMatch(/<button[^>]*>Conseguir entrada<\/button>/);
    expect(text(stub)).toContain("A nombre de Ana Pérez , ana.perez@unl.edu.ec.");
    expect(stub).toMatch(/<a href="\/foro\/auth\/google\/start[^"]*"[^>]*>Cambiar/);
    expect(stub).not.toContain("<form");
  });

  it("S1: names the account by its public name alone when the email could not be read", async () => {
    pageMock.mockResolvedValue(unl({ ...member, email: null }));

    const stub = office(await render());

    expect(stub).toContain("<b>Ana Pérez</b>");
    expect(stub).not.toContain("null");
  });

  it("promises a reminder by email to a registered member only when reminders are on, and says there is no confirmation email otherwise", async () => {
    pageMock.mockResolvedValue({ ...unl(member, { alreadyRegistered: true }), remindersOn: true });

    const on = await render();

    expect(on).toContain("Unos días antes te enviaremos un recordatorio");
    expect(on).not.toContain("No enviamos correo de confirmación");

    pageMock.mockResolvedValue({ ...unl(member, { alreadyRegistered: true }), remindersOn: false });

    const off = await render();

    expect(off).toContain("No enviamos correo de confirmación");
    expect(off).not.toContain("te enviaremos un recordatorio");
  });

  it("D7: offers a registered member the way to cancel (a full event included: that is what frees the seat), and nobody else", async () => {
    pageMock.mockResolvedValue(unl(member, { alreadyRegistered: true }));
    expect(await render()).toContain(QUIT);

    pageMock.mockResolvedValue(unl(member, { alreadyRegistered: true, state: "full" }));
    expect(await render()).toContain(QUIT);

    // Once registration closed the server would refuse: the page does not offer it, and says who to write to.
    pageMock.mockResolvedValue(unl(member, { alreadyRegistered: true, state: "closed" }));

    const closed = await render();

    expect(closed).not.toContain(QUIT);
    expect(closed).toContain("directiva de ASO");

    for (const other of [unl(member), unl(null), unl(member, { state: "full" }), unl(null, { state: "closed" }), open(), none()]) {
      pageMock.mockResolvedValue(other);
      expect(await render()).not.toContain(QUIT);
    }
  });

  it("is the ticket itself for who has one, with their name, the calendar and nothing to buy", async () => {
    pageMock.mockResolvedValue(unl(member, { alreadyRegistered: true }));
    const html = await render();

    expect(html).toContain("<h1>Ya tienes tu entrada.</h1>");
    expect(text(html.match(/<article class="ins-pass"[\s\S]*<\/article>/)?.[0] ?? "")).toMatch(/Taller de Docker.*Entrada a nombre de Ana Pérez/);
    expect(html).toMatch(/<a [^>]*href="\/api\/public\/events\/taller-docker\/calendar\.ics"[^>]*>(?:(?!<\/a>).)*Agregar a mi calendario/);
    expect(html).not.toContain(GET);
    // S5: a UNL registration holds a name and an email, so nothing else about the person is shown.
    expect(html).not.toMatch(/carrera|ciclo/i);

    pageMock.mockResolvedValue({ ...unl(member, { alreadyRegistered: true }), calendarHref: null });
    expect(await render()).not.toContain("calendar.ics");
  });

  it("shows the ticket too to a member who got it through the open form, with the way to cancel", async () => {
    pageMock.mockResolvedValue(open({ alreadyRegistered: true }, { ticketName: "Ana P." }));

    const html = await render();

    expect(html).toContain("<b>Ana P.</b>");
    expect(html).toContain(QUIT);
    expect(html).not.toContain("<form");
  });

  it("says so when the seats are gone or registration closed, with nothing to get", async () => {
    pageMock.mockResolvedValue(unl(member, { state: "full" }));
    let html = await render();
    expect(html).toContain("Entradas agotadas.");
    expect(html).not.toContain(GET);

    pageMock.mockResolvedValue(unl(null, { state: "closed" }));
    html = await render();
    expect(html).toContain("Las inscripciones cerraron.");
    expect(html).not.toContain("auth/google/start");
  });

  describe("S8: the Google login is not configured on this server", () => {
    it("says the UNL registration is not available right now to a visitor, instead of a sign-in that cannot work", async () => {
      pageMock.mockResolvedValue(unl(null, {}, { loginAvailable: false }));

      const html = await render();
      const stub = office(html);

      expect(stub).toMatch(/<p role="status">La inscripción con cuenta UNL no está disponible en este momento\./);
      expect(html).not.toContain("auth/google");
      expect(html).not.toContain("con Google");
      expect(html).not.toContain(GET);
      expect(html).toContain("Taller de Docker");
      expect(html).toContain("Quedan 30 cupos");
    });

    it("still lets someone who is already signed in reserve, and still tells a registered member they are in", async () => {
      pageMock.mockResolvedValue(unl(member, {}, { loginAvailable: false }));
      expect(await render()).toContain(GET);

      pageMock.mockResolvedValue(unl(member, { alreadyRegistered: true }, { loginAvailable: false }));
      expect(await render()).toContain("Ya tienes tu entrada.");
    });

    it("keeps saying a full or closed event is full or closed before anything about the login", async () => {
      pageMock.mockResolvedValue(unl(null, { state: "closed" }, { loginAvailable: false }));

      const html = await render();

      expect(html).toContain("Las inscripciones cerraron.");
      expect(html).not.toContain("no está disponible en este momento");
    });

    it("does not touch the open form, which has no Google login", async () => {
      pageMock.mockResolvedValue(open());

      expect(await render()).not.toContain("no está disponible en este momento");
    });
  });

  describe("D5: a failed sign-in comes back to this page and is told in registration words", () => {
    it.each(["unavailable", "failed", "denied", "verification"])("shows %s as an alert above the sign-in, with a button to try again, and never says foro", async (code) => {
      pageMock.mockResolvedValue(unl(null));

      const html = await render({ error: code });
      const stub = office(html);
      const alert = stub.match(/<div role="alert"[\s\S]*?<\/div>/)?.[0] ?? "";

      expect(alert).not.toBe("");
      expect(alert).not.toMatch(/foro/i);
      expect(stub.indexOf(alert)).toBeLessThan(stub.indexOf("auth/google/start"));
      expect(stub).toContain("Intentar de nuevo");
      expect(stub).not.toContain("Continuar con Google");
      expect(stub).toContain('href="/foro/auth/google/start?next=%2Finscripciones%2Ftaller-docker"');
    });

    it("explains a refused account by pointing to the institutional one", async () => {
      pageMock.mockResolvedValue(unl(null));

      expect(await render({ error: "denied" })).toContain("Esa cuenta no puede entrar. Usa tu correo institucional @unl.edu.ec.");
    });

    it.each([{ error: "suspended" }, { error: "<script>" }, { error: ["denied", "failed"] }, {}])("ignores an unknown or forum-only code (%j): the plain sign-in", async (query) => {
      pageMock.mockResolvedValue(unl(null));

      const html = await render(query);

      expect(html).not.toContain('role="alert"');
      expect(html).toContain("Continuar con Google");
    });

    it("does not show the problem to someone signed in or on an event that offers no sign-in", async () => {
      pageMock.mockResolvedValue(unl(member));
      expect(await render({ error: "denied" })).not.toContain('role="alert"');

      pageMock.mockResolvedValue(unl(null, {}, { loginAvailable: false }));
      expect(await render({ error: "denied" })).not.toContain('role="alert"');
    });
  });

  it("links the privacy policy where the member reserves with their account's data", async () => {
    pageMock.mockResolvedValue(unl(member));

    expect(office(await render())).toMatch(PRIVACY_LINK);
  });

  it.each([
    ["full", "a UNL event", () => unl(null, { state: "full" })],
    ["closed", "a UNL event", () => unl(null, { state: "closed" })],
    ["full", "an open event", () => open({ state: "full" })],
    ["closed", "an open event", () => open({ state: "closed" })],
  ])("offers the other activities once registration is %s for %s", async (_state, _label, build) => {
    pageMock.mockResolvedValue(build());

    expect(office(await render())).toMatch(/<a [^>]*href="\/inscripciones"[^>]*>Ver otras actividades/);
  });

  it("is a 404 for an unknown or non-public event", async () => {
    pageMock.mockResolvedValue(null);

    await expect(render()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("the open registration of the same page", () => {
  it("shows the event and the form to someone without a session, with no Google button", async () => {
    pageMock.mockResolvedValue(open({ capacity: 30, registered: 12, deadline: new Date("2026-11-18T23:00:00Z") }));

    const html = await render();
    const stub = office(html);

    expect(html).toContain("Taller de Docker");
    expect(text(stub)).toContain("Quedan 18 cupos Cierra el 18 nov 2026, 18:00");
    for (const name of ["name", "email", "institution", "career", "semester"]) expect(stub).toContain(`name="${name}"`);
    expect(stub).toMatch(/<button[^>]*type="submit"[^>]*>Conseguir entrada/);
    expect(stub).toContain("Usamos tus datos solo para esta actividad");
    expect(stub).toMatch(PRIVACY_LINK);
    expect(html).not.toContain("auth/google/start");
    expect(html).not.toMatch(/\busted\b|\bSu inscripción\b/i);
  });

  it("says the form's last field is the optional ciclo", async () => {
    pageMock.mockResolvedValue(open());

    expect(await render()).toMatch(/<label[^>]*>Ciclo \(opcional\)<\/label>/);
  });

  it.each([
    ["full", "Entradas agotadas."],
    ["closed", "Las inscripciones cerraron."],
  ])("hides the form when it is %s, and says so", async (state, message) => {
    pageMock.mockResolvedValue(open({ state, capacity: 2, registered: 2 }));

    const html = await render();

    expect(html).not.toContain("<form");
    expect(html).toContain(message);
    expect(html).toContain("Taller de Docker");
  });

  it("shows a working form with the widget key when Turnstile is fully configured", async () => {
    pageMock.mockResolvedValue(open({}, { siteKey: "0x4AAAA-site_key", captchaMisconfigured: false }));

    const html = await render();

    expect(html).toContain("<form");
    expect(html).toContain('name="email"');
    expect(html).not.toContain("no está disponible");
  });

  it("does not offer a form nobody can submit when the Turnstile secret has no site key: it says registration is unavailable and keeps the event", async () => {
    pageMock.mockResolvedValue(open({ capacity: 30, registered: 12 }, { captchaMisconfigured: true }));

    const html = await render();

    expect(html).not.toContain("<form");
    expect(html).not.toContain('name="email"');
    expect(html).not.toContain("Completa la verificación");
    expect(html).toContain("La inscripción no está disponible en este momento.");
    expect(html).toContain("Taller de Docker");
    expect(html).toContain("Quedan 18 cupos");
  });
});

describe("an event without registration", () => {
  it("is free entry: it says so, offers the calendar and has nothing to fill in", async () => {
    pageMock.mockResolvedValue(none());

    const stub = office(await render());

    expect(stub).toContain("Entrada libre: esta actividad no pide inscripción.");
    expect(stub).toMatch(/<a [^>]*href="\/api\/public\/events\/taller-docker\/calendar\.ics"[^>]*>(?:(?!<\/a>).)*Agregar a mi calendario/);
    expect(stub).not.toMatch(/<form|<button|auth\/google|Quedan|ins-seats/);
  });

  it("offers no calendar link when there is nothing to add", async () => {
    pageMock.mockResolvedValue(none({ calendarHref: null }));

    const html = await render();

    expect(html).toContain("Entrada libre");
    expect(html).not.toContain("calendar.ics");
    expect(html).not.toContain("Guárdala");
  });
});

describe("the event 404", () => {
  it("is about the activity, without forum wording, and leads back to the list", () => {
    const html = renderToStaticMarkup(EventNotFound());

    expect(html).toContain("<h1>No encontramos esa actividad.</h1>");
    expect(html).not.toMatch(/categoría|hilo|foro/i);
    expect(html).toMatch(/<a [^>]*href="\/inscripciones"[^>]*>Ver las que vienen/);
  });
});

describe("the registration layout", () => {
  const layout = async () => renderToStaticMarkup(await RegistrationLayout({ children: "contenido" }));

  it("is its own shell: a skip link, the brand and one main landmark", async () => {
    const html = await layout();

    expect(html).toContain('href="#registration-main"');
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain("contenido");
    expect(html).toContain("ASO Computación");
  });

  it("D8: its own top bar is named Inscripciones and its brand leads to the list, the same on every page of the route", async () => {
    const html = await layout();
    const bar = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";

    expect(bar).toMatch(/<a [^>]*aria-label="ASO Computación Inscripciones, inicio"[^>]*href="\/inscripciones"/);
    expect(bar).toContain("ASO Computación Inscripciones, inicio");
    expect(bar).not.toMatch(/foro/i);
  });

  it("wears the site bar: back to the site's home, and Inscripciones as the current place", async () => {
    const bar = (await layout()).match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";
    const site = bar.match(/<nav aria-label="Sitio"[\s\S]*?<\/nav>/)?.[0] ?? "";

    expect(bar).toMatch(/<header class="(?![^"]*\bborder)[^"]*\bbg-background\b/);
    expect(site).toMatch(/<a href="https:\/\/aso-computacion-landing\.pages\.dev\/"[^>]*>Inicio<\/a>/);
    expect(site).toMatch(/<a [^>]*aria-current="page"[^>]*>Inscripciones<\/a>/);
  });

  it("has no forum rail, no forum name and no link into the forum", async () => {
    const html = await layout();

    expect(html).not.toMatch(/href="\/foro/);
    expect(html).not.toContain("Foro");
    expect(html).not.toContain("forum-rail");
  });
});

describe("the route owns its styles", () => {
  const dir = join(__dirname, "..", "..", "..", "..", "app", "inscripciones");
  const files = (folder: string): string[] =>
    readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(folder, entry.name)) : [join(folder, entry.name)]));

  it("depends on nothing under app/foro: no forum.css, no forum component", () => {
    for (const file of files(dir).filter((name) => /\.(tsx?|css)$/.test(name))) {
      const specifiers = [...readFileSync(file, "utf8").matchAll(/(?:from|import)\s+["']([^"']+)["']/g)].map((match) => match[1] ?? "");

      expect(specifiers.filter((specifier) => /forum\.css|(^|\/)foro(\/|$)/.test(specifier)), file).toEqual([]);
    }
  });

  it("defines the ticket office and the pass the route uses, and the forum stylesheet defines neither", () => {
    const own = files(dir).filter((name) => name.endsWith(".css"));
    const css = own.map((file) => readFileSync(file, "utf8")).join("\n");
    const forum = readFileSync(join(dir, "..", "foro", "forum.css"), "utf8");

    expect(own.length).toBeGreaterThan(0);
    for (const selector of [".ins-ticket", ".ins-pass"]) {
      expect(css).toContain(selector);
      expect(forum).not.toContain(selector);
    }
  });

  it("does not borrow the forum gate's auth-branch pieces", () => {
    for (const file of files(dir).filter((name) => /\.(tsx?|css)$/.test(name))) {
      expect(readFileSync(file, "utf8"), file).not.toContain("auth-branch");
    }
  });
});
