import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock, revalidatePathMock } = vi.hoisted(() => ({ cookiesMock: vi.fn(), revalidatePathMock: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: cookiesMock, headers: vi.fn(async () => new Headers()) }));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

import { AUTH_COOKIE_NAME } from "@/infrastructure/auth/session-jwt";
import { FORUM_COOKIE_NAME } from "@/infrastructure/forum/forum-session-jwt";
import { REGISTRATION_SESSION_EXPIRED_RESULT } from "@/interface/event-registration/registration-action-errors";
import * as registration from "@/interface/forum/event-registration";
import { getEventRegistrationPage, getRegistrationAccess } from "@/interface/forum/event-registration-read";
import { getForumServices } from "@/interface/forum/forum-container";
import { signInAs } from "@/tests/support/test-auth";
import { addTestEvent, testEventRegistration } from "@/tests/support/test-event-registration";
import { signInToForumAs } from "@/tests/support/test-forum";

const ACTIONS_PATH = "src/interface/forum/event-registration.ts";
const stored = () => testEventRegistration.registrations.all();

function jar(cookies: Record<string, string | undefined>): void {
  cookiesMock.mockResolvedValue({ get: (name: string) => (cookies[name] === undefined ? undefined : { name, value: cookies[name] }) });
}

async function signIn(overrides: Parameters<typeof signInToForumAs>[0] = {}) {
  const session = await signInToForumAs(overrides);

  jar({ [FORUM_COOKIE_NAME]: session.cookie });

  return session;
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubEnv("ADMIN_SECRET", "admin-secret-admin-secret-admin-secret-1234");
  vi.stubEnv("FORUM_SESSION_SECRET", "forum-secret-forum-secret-forum-secret-1234");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await addTestEvent({ registrationMode: "unl" });
});

describe("registerForEvent requires a forum member", () => {
  it("opens with the member guard", () => {
    const source = readFileSync(ACTIONS_PATH, "utf8");
    const bodies = [...source.matchAll(/export async function (\w+)\s*\([^)]*\)[^{]*\{\s*try \{\s*([^\n]*)\n/g)];

    expect(bodies.map(([, name]) => name)).toEqual(["registerForEvent"]);
    expect(bodies[0]![2]).toMatch(/^const member = await requireForumMember\(\);$/);
  });

  it.each([
    ["no cookie", {}],
    ["only an admin session", { [AUTH_COOKIE_NAME]: "ADMIN" }],
    ["an admin session planted in the forum cookie", { [FORUM_COOKIE_NAME]: "ADMIN" }],
  ])("is refused with %s: nothing stored", async (_label, cookies) => {
    jar(Object.fromEntries(await Promise.all(Object.entries(cookies).map(async ([key, who]) => [key, await signInAs(who as "ADMIN")]))));

    expect(await registration.registerForEvent("taller-de-git")).toEqual(REGISTRATION_SESSION_EXPIRED_RESULT);
    expect(stored()).toHaveLength(0);
  });
});

describe("registerForEvent", () => {
  it("registers the signed-in member with the verified name and email the forum holds, nothing from the caller", async () => {
    await signIn({ id: "m1", email: "ana@unl.edu.ec", displayName: "Ana Pérez" });

    expect(await registration.registerForEvent("taller-de-git")).toEqual({ success: true });
    expect(stored()).toEqual([expect.objectContaining({ mode: "unl", name: "Ana Pérez", email: "ana@unl.edu.ec", career: null, semester: null })]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/inscripciones/taller-de-git");
  });

  it("registers a person once: the second try says so and changes nothing", async () => {
    await signIn({ id: "m1" });
    await registration.registerForEvent("taller-de-git");
    const [first] = stored();

    expect(await registration.registerForEvent("taller-de-git")).toEqual({ error: "Ya tienes tu entrada para esta actividad." });
    expect(stored()).toEqual([first]);
  });

  it("refuses a suspended member (the guard no longer accepts their session) and an email outside the institutional domain", async () => {
    await signIn({ id: "m1", status: "SUSPENDED" });
    expect(await registration.registerForEvent("taller-de-git")).toEqual(REGISTRATION_SESSION_EXPIRED_RESULT);

    testEventRegistration.registrations.clear();
    await signIn({ id: "m2", email: "ana@gmail.com", googleSub: "sub-2" });
    expect(await registration.registerForEvent("taller-de-git")).toEqual({ error: "Tu cuenta no puede conseguir entradas. Usa tu cuenta institucional @unl.edu.ec." });
    expect(stored()).toHaveLength(0);
  });

  it("D5: an expired session and a refused account are told in registration words, never as the forum, and the expired one can offer the sign-in", async () => {
    jar({});
    const expired = await registration.registerForEvent("taller-de-git");

    await signIn({ id: "m2", email: "ana@gmail.com", googleSub: "sub-2" });
    const refused = await registration.registerForEvent("taller-de-git");

    expect(expired).toEqual({ error: "Tu sesión terminó. Entra de nuevo con tu cuenta @unl.edu.ec para conseguir tu entrada.", sessionExpired: true });

    for (const result of [expired, refused]) {
      expect(result.error).not.toMatch(/foro/i);
    }
  });

  it("says why when the event is full, closed, open-form only or unknown", async () => {
    await addTestEvent({ title: "Lleno", registrationMode: "unl", registrationCapacity: 1 });
    await addTestEvent({ title: "Cerrado", registrationMode: "unl", registrationDeadline: new Date("2020-01-01T00:00:00.000Z") });
    await addTestEvent({ title: "Formulario", registrationMode: "open" });
    await signIn({ id: "m1" });
    testEventRegistration.registrations.clear();
    await signIn({ id: "m2", email: "luis@unl.edu.ec", googleSub: "sub-m2" });

    await registration.registerForEvent("lleno");
    await signIn({ id: "m3", email: "eva@unl.edu.ec", googleSub: "sub-m3" });

    expect(await registration.registerForEvent("lleno")).toEqual({ error: "Ya no quedan cupos para esta actividad." });
    expect(await registration.registerForEvent("cerrado")).toEqual({ error: "Las inscripciones de esta actividad ya cerraron." });
    expect(await registration.registerForEvent("formulario")).toEqual({ error: "Esta actividad no admite inscripción con cuenta UNL." });
    expect(await registration.registerForEvent("nada")).toEqual({ error: "No encontramos esa actividad." });
    expect(stored()).toHaveLength(1);
  });
});

describe("getEventRegistrationPage", () => {
  it("shows a visitor the UNL state without personal data, and a member whether they are already in", async () => {
    jar({});

    expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", member: null, status: { mode: "unl", state: "open", alreadyRegistered: false } });

    await signIn({ id: "m1" });
    await registration.registerForEvent("taller-de-git");

    expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", member: { memberId: "m1" }, status: { alreadyRegistered: true } });
  });

  it("keeps the ticket of an event known only by its month for as long as it takes registrations, and drops it once closed and over", async () => {
    await addTestEvent({ title: "Solo mes", registrationMode: "unl", date: "2099-03-01", datePrecision: "month" });
    await addTestEvent({ title: "Con día", registrationMode: "unl", date: "2099-03-01", datePrecision: "day" });
    await signIn({ id: "m1", displayName: "María Cuenca" });
    await registration.registerForEvent("solo-mes");
    await registration.registerForEvent("con-dia");

    const after = new Date("2099-04-10T15:00:00Z");

    expect(await getEventRegistrationPage("solo-mes", after)).toMatchObject({ status: { state: "open", alreadyRegistered: true }, ticketName: "María Cuenca" });
    expect(await getEventRegistrationPage("con-dia", after)).toMatchObject({ status: { state: "closed", alreadyRegistered: true }, ticketName: null });
  });

  it("S1: gives the UNL page the signed-in member's own email, and only their public name when the account cannot be read", async () => {
    await signIn({ id: "m1", displayName: "María Cuenca", email: "maria.cuenca@unl.edu.ec" });

    expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", member: { memberId: "m1", displayName: "María Cuenca", email: "maria.cuenca@unl.edu.ec" } });

    vi.spyOn(getForumServices().ownAccount, "execute").mockRejectedValueOnce(new Error("database is down for maria.cuenca@unl.edu.ec"));

    expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", member: { memberId: "m1", displayName: "María Cuenca", email: null } });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("maria.cuenca");
  });

  describe("S8: whether the Google sign-in of the UNL page can work", () => {
    const configured = { FORUM_ALLOWED_EMAIL_DOMAIN: "unl.edu.ec", GOOGLE_CLIENT_ID: "client-id", GOOGLE_CLIENT_SECRET: "client-secret", AUTH_URL: "https://admin.example.org" };

    beforeEach(() => {
      jar({});
      for (const [name, value] of Object.entries(configured)) vi.stubEnv(name, value);
    });

    it("is available when the forum's Google login is fully configured", async () => {
      expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", loginAvailable: true });
    });

    it.each(["FORUM_ALLOWED_EMAIL_DOMAIN", "FORUM_SESSION_SECRET", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "AUTH_URL"])("is not available without %s: the page must not offer a sign-in that cannot work", async (name) => {
      vi.stubEnv(name, "");

      expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", member: null, loginAvailable: false });
    });
  });

  it("tells the UNL page whether reminders will be sent, which depends on the mail being set up", async () => {
    jar({});
    vi.stubEnv("AUTH_URL", "https://admin.example.org");
    vi.stubEnv("MAIL_GMAIL_USER", "asociacion@gmail.com");
    vi.stubEnv("MAIL_GMAIL_APP_PASSWORD", "abcdefghijklmnop");

    expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", remindersOn: true });

    vi.stubEnv("MAIL_GMAIL_APP_PASSWORD", "");
    expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", remindersOn: false });

    vi.stubEnv("MAIL_GMAIL_APP_PASSWORD", "abcdefghijklmnop");
    vi.stubEnv("AUTH_URL", "");
    expect(await getEventRegistrationPage("taller-de-git")).toMatchObject({ kind: "unl", remindersOn: false });
  });

  it("offers the open form to anyone, without a session, with the live seats and the widget key when there is one", async () => {
    await addTestEvent({ title: "Abierto", registrationMode: "open", registrationCapacity: 2 });
    vi.stubEnv("TURNSTILE_SITE_KEY", "0x4AAAA-site_key");
    jar({});

    const page = await getEventRegistrationPage("abierto");

    expect(page).toMatchObject({ kind: "open", siteKey: "0x4AAAA-site_key", status: { mode: "open", state: "open", capacity: 2, registered: 0 } });

    vi.stubEnv("TURNSTILE_SITE_KEY", "");
    expect(await getEventRegistrationPage("abierto")).toMatchObject({ kind: "open", siteKey: undefined });
  });

  describe("Turnstile configuration of the open form", () => {
    const secret = "cf-secret-for-tests";
    const siteKey = "0x4AAAA-site_key";

    beforeEach(async () => {
      await addTestEvent({ title: "Abierto", registrationMode: "open" });
      jar({});
    });

    it("both keys: the widget is offered and nothing is misconfigured", async () => {
      vi.stubEnv("TURNSTILE_SECRET_KEY", secret);
      vi.stubEnv("TURNSTILE_SITE_KEY", siteKey);

      expect(await getEventRegistrationPage("abierto")).toMatchObject({ kind: "open", siteKey, captchaMisconfigured: false });
      expect(console.error).not.toHaveBeenCalled();
    });

    it("secret without a site key: the form is marked unusable and the misconfiguration is logged once, naming the missing key", async () => {
      vi.stubEnv("TURNSTILE_SECRET_KEY", secret);
      vi.stubEnv("TURNSTILE_SITE_KEY", "");

      for (const attempt of [1, 2, 3]) {
        expect(await getEventRegistrationPage("abierto"), `visit ${attempt}`).toMatchObject({ kind: "open", siteKey: undefined, captchaMisconfigured: true });
      }

      expect(console.error).toHaveBeenCalledTimes(1);
      expect(vi.mocked(console.error).mock.calls[0]![0]).toContain("TURNSTILE_SITE_KEY");
      expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(secret);
    });

    it("a placeholder or malformed site key counts as missing", async () => {
      vi.stubEnv("TURNSTILE_SECRET_KEY", secret);

      for (const value of ["__REPLACE_TURNSTILE_SITE_KEY__", "not a key!"]) {
        vi.stubEnv("TURNSTILE_SITE_KEY", value);
        expect(await getEventRegistrationPage("abierto"), value).toMatchObject({ kind: "open", captchaMisconfigured: true });
      }
    });

    it("a site key without the secret, or neither key: not flagged here (the endpoint decides by environment)", async () => {
      vi.stubEnv("TURNSTILE_SECRET_KEY", "");
      vi.stubEnv("TURNSTILE_SITE_KEY", siteKey);
      expect(await getEventRegistrationPage("abierto")).toMatchObject({ kind: "open", captchaMisconfigured: false });

      vi.stubEnv("TURNSTILE_SITE_KEY", "");
      expect(await getEventRegistrationPage("abierto")).toMatchObject({ kind: "open", siteKey: undefined, captchaMisconfigured: false });
    });
  });

  it("keeps showing an open event that is full or closed, so the page can say so instead of hiding it", async () => {
    const event = await addTestEvent({ title: "Lleno", registrationMode: "open", registrationCapacity: 1 });
    await addTestEvent({ title: "Pasado", registrationMode: "open", date: "2000-01-01" });
    const registered = await testEventRegistration.services.registerOpen.execute({
      slug: "lleno",
      form: { name: "Ana", email: "ana@example.com", institution: "Universidad Nacional de Loja", career: "Computación", semester: 3 },
    });

    // The seat is taken when the email is confirmed, not before.
    expect(registered.status).toBe("registered");
    await testEventRegistration.registrations.confirm(event.id, registered.status === "registered" ? registered.registration.id : "", new Date());
    jar({});

    expect(await getEventRegistrationPage("lleno")).toMatchObject({ kind: "open", status: { state: "full", registered: 1 } });
    expect(await getEventRegistrationPage("pasado")).toMatchObject({ kind: "open", status: { state: "closed" } });
  });

  it("explains an event without registration and offers its calendar only while it has an upcoming exact day", async () => {
    await addTestEvent({ title: "Sin", registrationMode: "none", lugar: "Auditorio" });
    await addTestEvent({ title: "Sin día", registrationMode: "none", date: "2099-12-01", datePrecision: "month" });
    await addTestEvent({ title: "Ya pasó", registrationMode: "none", date: "2000-01-01" });
    jar({});

    expect(await getEventRegistrationPage("sin")).toMatchObject({ kind: "none", calendarHref: "/api/public/events/sin/calendar.ics", event: { title: "Sin", lugar: "Auditorio" } });
    expect(await getEventRegistrationPage("sin-dia")).toMatchObject({ kind: "none", calendarHref: null });
    expect(await getEventRegistrationPage("ya-paso")).toMatchObject({ kind: "none", calendarHref: null });
  });

  it("gives the calendar link to an open event too, for the confirmation", async () => {
    await addTestEvent({ title: "Abierto", registrationMode: "open" });
    jar({});

    expect(await getEventRegistrationPage("abierto")).toMatchObject({ kind: "open", calendarHref: "/api/public/events/abierto/calendar.ics" });
  });

  it("is null for an unknown event and one that is not public", async () => {
    await addTestEvent({ title: "Borrador", registrationMode: "open", isPublished: false });
    await addTestEvent({ title: "Borrador sin", registrationMode: "none", isPublished: false });
    jar({});

    for (const slug of ["nada", "borrador", "borrador-sin"]) expect(await getEventRegistrationPage(slug), slug).toBeNull();
  });
});

describe("S1/S2: getRegistrationAccess, what the header of the list offers this browser", () => {
  const configured = { FORUM_ALLOWED_EMAIL_DOMAIN: "unl.edu.ec", GOOGLE_CLIENT_ID: "client-id", GOOGLE_CLIENT_SECRET: "client-secret", AUTH_URL: "https://admin.example.org" };

  beforeEach(() => {
    for (const [name, value] of Object.entries(configured)) vi.stubEnv(name, value);
  });

  it("offers the sign-in to a visitor when it is configured", async () => {
    jar({});

    expect(await getRegistrationAccess()).toEqual({ member: null, loginAvailable: true });
  });

  it("does not offer it when it is not configured", async () => {
    jar({});
    vi.stubEnv("GOOGLE_CLIENT_ID", "");

    expect(await getRegistrationAccess()).toEqual({ member: null, loginAvailable: false });
  });

  it("names the signed-in member with their own email", async () => {
    await signIn({ id: "m1", displayName: "María Cuenca", email: "maria.cuenca@unl.edu.ec" });

    expect(await getRegistrationAccess()).toEqual({ member: { name: "María Cuenca", email: "maria.cuenca@unl.edu.ec" }, loginAvailable: true });
  });

  it("treats the browser as a visitor, and says so in the log without personal data, when the account cannot be read", async () => {
    await signIn({ id: "m1", displayName: "María Cuenca", email: "maria.cuenca@unl.edu.ec" });
    vi.spyOn(getForumServices().ownAccount, "execute").mockRejectedValueOnce(new Error("database is down for maria.cuenca@unl.edu.ec"));

    expect(await getRegistrationAccess()).toEqual({ member: null, loginAvailable: true });
    expect(console.error).toHaveBeenCalledOnce();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("maria.cuenca");
  });
});
