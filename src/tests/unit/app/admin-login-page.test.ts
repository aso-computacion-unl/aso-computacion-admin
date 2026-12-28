import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { availability } = vi.hoisted(() => ({ availability: vi.fn() }));

vi.mock("../../../../app/_components/brand-mark", () => ({ BrandIsotype: () => createElement("img", { "data-brand": "logo", alt: "" }) }));
vi.mock("@/infrastructure/auth/auth-config", () => ({ loginAvailability: availability }));
vi.mock("@/interface/auth/actions", () => ({ login: vi.fn() }));
vi.mock("@/interface/auth/report-auth-config", () => ({ reportAuthConfigProblems: vi.fn() }));


import LoginPage from "../../../../app/login/page";

const render = async (error?: string) => renderToStaticMarkup(await LoginPage({ searchParams: Promise.resolve(error ? { error } : {}) }));

describe("the admin login with Google available", () => {
  beforeEach(() => availability.mockReturnValue({ google: true, emergency: true, problems: [] }));

  it("offers 'Entrar con Google' as a plain link that starts the redirect flow", async () => {
    const link = (await render()).match(/<a [^>]*href="\/auth\/google\/start"[^>]*>.*?<\/a>/)?.[0] ?? "";

    expect(link).toContain("Entrar con Google");
  });

  it("draws the link as the shared Google button, with Google's mark, like the forum", async () => {
    const link = (await render()).match(/<a [^>]*href="\/auth\/google\/start"[^>]*>.*?<\/a>/)?.[0] ?? "";

    expect(link).toContain("google-button");
    expect(link).toContain("<svg");
    expect(link).toContain("#4285F4");
  });
});

describe("the admin login and the privacy policy", () => {
  it.each([
    ["Google", { google: true, emergency: true, problems: [] }],
    ["the password alone", { google: false, emergency: true, problems: [] }],
  ])("links the public site's policy with %s as the way in", async (_way, available) => {
    availability.mockReturnValue(available);

    expect(await render()).toMatch(/<a [^>]*href="https:\/\/aso-computacion-landing\.pages\.dev\/privacidad\/"[^>]*>Política de privacidad<\/a>/);
  });
});

describe("the admin login card", () => {
  beforeEach(() => availability.mockReturnValue({ google: true, emergency: true, problems: [] }));

  it("is one card in the one main landmark: the mark, one h1 that says what to do, then the way in", async () => {
    const html = await render();

    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<section aria-labelledby="login-title"/);
    expect(html).toMatch(/<h1[^>]*id="login-title"[^>]*>Entra al panel\.<\/h1>/);
    expect(html).toContain('data-brand="logo"');
    expect(html.indexOf('data-brand="logo"')).toBeLessThan(html.indexOf('id="login-title"'));
    expect(html.indexOf('id="login-title"')).toBeLessThan(html.indexOf("Entrar con Google"));
  });

  it("drops the branch decoration and the explanatory copy", async () => {
    const html = await render();

    expect(html).not.toContain('class="branch"');
    expect(html).not.toContain("git branch");
    expect(html).not.toContain("HEAD →");
    expect(html).not.toContain("Eventos y galerías");
  });

  it("stands on one ground, without brackets, and leads back to the public site", async () => {
    const html = await render();

    expect(html).not.toContain('data-slot="brackets"');
    expect(html).toMatch(/<a href="https:\/\/aso-computacion-landing\.pages\.dev\/"[^>]*>[\s\S]*?Volver a la página<\/a>/);
  });

  it("offers the emergency access as a quiet, closed disclosure after the Google button", async () => {
    const html = await render();

    expect(html).toMatch(/<details class="emergency[^"]*"[^>]*>\s*<summary[^>]*>[\s\S]*Acceso de emergencia<\/summary>/);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html.indexOf("Entrar con Google")).toBeLessThan(html.indexOf("Acceso de emergencia"));
  });

  it("keeps the emergency form's fields as they were", async () => {
    const html = await render();

    expect(html).toContain('name="password"');
    expect(html).toContain('id="password"');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain("Iniciar sesión");
  });
});

describe("the admin login states", () => {
  beforeEach(() => availability.mockReturnValue({ google: true, emergency: true, problems: [] }));

  it("shows the error of the query as one alert in the card, above the Google button", async () => {
    const html = await render("verification");

    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(html).toContain("No pudimos verificar tu cuenta de Google");
    expect(html.indexOf('role="alert"')).toBeLessThan(html.indexOf('href="/auth/google/start"'));
  });

  it("shows the invitation error in the same place", async () => {
    const html = await render("invite");

    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(html).toContain("La invitación no es válida");
  });

  it("shows no alert for an unknown error code", async () => {
    expect(await render("<script>")).not.toContain('role="alert"');
  });

  it("without Google, asks for the password in the card and offers no Google button or disclosure", async () => {
    availability.mockReturnValue({ google: false, emergency: true, problems: [] });
    const html = await render();

    expect(html).toContain('name="password"');
    expect(html).toContain('data-brand="logo"');
    expect(html).not.toContain("Entrar con Google");
    expect(html).not.toContain("<details");
  });

  it("with half-set Google variables, says so and keeps the password form for the emergency access", async () => {
    availability.mockReturnValue({ google: false, emergency: true, problems: ["GOOGLE_CLIENT_ID"] });
    const html = await render();

    expect(html).toContain("Configuración incompleta");
    expect(html).toContain('name="password"');
    expect(html).not.toContain("Entrar con Google");
  });

  it("with no way in at all, only says the access is unavailable", async () => {
    availability.mockReturnValue({ google: false, emergency: false, problems: ["GOOGLE_CLIENT_ID"] });
    const html = await render();

    expect(html).toContain("Configuración incompleta");
    expect(html).not.toContain('name="password"');
    expect(html).not.toContain("Entrar con Google");
  });
});
