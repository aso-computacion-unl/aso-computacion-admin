import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Actor } from "@/domain/user";

const { cookiesMock, requirePageSessionMock, reportsMock } = vi.hoisted(() => ({ cookiesMock: vi.fn(), requirePageSessionMock: vi.fn(), reportsMock: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: cookiesMock, headers: vi.fn(async () => new Headers()) }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  usePathname: () => "/admin",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/interface/auth/require-page-session", () => ({ requirePageSession: requirePageSessionMock }));
vi.mock("@/interface/admin/forum/forum-moderation-read", () => ({ getAdminForumReports: reportsMock }));
vi.mock("@/interface/auth/actions", () => ({ logout: vi.fn() }));

import AdminLayout from "../../../../app/admin/layout";
import ForumLayout from "../../../../app/foro/layout";
import { BREAK_GLASS_NOTICE } from "@/interface/admin/role-labels";
import { cookieJar, forumMemberJar, stubForumSecrets } from "@/tests/support/forum-page";

const actor = (overrides: Partial<Actor> = {}): Actor => ({
  kind: "user",
  sessionId: "s1",
  userId: "u1",
  name: "Ana Pérez",
  role: "ADMIN",
  ...overrides,
});

const renderAdmin = async (current: Actor) => {
  requirePageSessionMock.mockResolvedValue(current);

  return renderToStaticMarkup(await AdminLayout({ children: createElement("p", null, "contenido") }));
};
const renderForum = async () => renderToStaticMarkup(await ForumLayout({ children: createElement("p", null, "contenido") }));

/** The top bar is the first `<header>` of the page. */
const topBar = (html: string) => html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";
/** The rail is the `<aside>` of the page; the phone's tab bar is the fixed `<nav>` after it. */
const rail = (html: string) => html.match(/<aside[\s\S]*?<\/aside>/)?.[0] ?? "";
const tabBar = (html: string) => html.match(/<nav[^>]*class="[^"]*fixed[^"]*"[\s\S]*?<\/nav>/)?.[0] ?? "";
const railNav = (html: string) => rail(html).match(/<nav[\s\S]*?<\/nav>/)?.[0] ?? "";
/** The session: the rail's card (desktop); on a phone, the button of the top bar and the menu it opens. */
const railCard = (html: string) => rail(html).match(/<section[\s\S]*?<\/section>/)?.[0] ?? "";
const accountButton = (html: string) => topBar(html).match(/<button [^>]*aria-haspopup="true"[\s\S]*?<\/button>/)?.[0] ?? "";
const accountMenu = (html: string) => topBar(html).split(accountButton(html))[1] ?? "";
const linksOf = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => [match[1], match[2]?.replace(/<[^>]+>/g, "")]);
const emergencyActor = () => actor({ kind: "break_glass", userId: null, name: "Acceso de emergencia" });

beforeEach(() => {
  vi.clearAllMocks();
  stubForumSecrets();
  cookiesMock.mockResolvedValue(cookieJar({}));
  reportsMock.mockResolvedValue({ total: 0 });
});

describe("who is signed in: the rail's card and the phone's account menu", () => {
  it("names an administrator, with the role, on the rail and in the phone's menu", async () => {
    const html = await renderAdmin(actor());

    expect(railCard(html)).toContain('aria-label="Sesión: Ana Pérez, Administrador"');
    expect(railCard(html)).toContain(">AP<");
    expect(railCard(html)).toContain(">Administrador<");
    expect(accountButton(html)).toContain(">AP<");
    expect(accountMenu(html)).toContain("Ana Pérez");
    expect(accountMenu(html)).toContain(">Administrador<");
  });

  it("names an editor and their role", async () => {
    const html = await renderAdmin(actor({ role: "EDITOR", name: "Luis Mora" }));

    expect(railCard(html)).toContain("Luis Mora");
    expect(railCard(html)).toContain(">Editor<");
    expect(html).not.toContain("Administrador");
  });

  it("offers «Mis sesiones» and «Cerrar sesión», in that order, on the rail and in the phone's menu", async () => {
    const html = await renderAdmin(actor());

    for (const place of [railCard(html), accountMenu(html)]) {
      const order = ['href="/admin/sesiones"', "Cerrar sesión"].map((text) => place.indexOf(text));

      expect(place).toContain("Mis sesiones");
      expect(order).not.toContain(-1);
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(place).toMatch(/<button [^>]*type="submit"[\s\S]*Cerrar sesión/);
    }
  });

  it("marks the whole card in the emergency session, with the notice and no «Mis sesiones»", async () => {
    const html = await renderAdmin(emergencyActor());
    const card = railCard(html);

    expect(card.match(/<section[^>]*>/)?.[0]).toContain("data-emergency");
    expect(card).toContain('aria-label="Sesión: acceso de emergencia"');
    expect(card).toContain(">Acceso de emergencia<");
    expect(accountMenu(html)).toMatch(/<button [^>]*class="[^"]*bg-destructive[^"]*"[\s\S]*Cerrar sesión/);

    for (const place of [card, accountMenu(html)]) {
      expect(place).toContain("Cerrar sesión");
      expect(place).toContain(BREAK_GLASS_NOTICE);
      expect(place).not.toContain("Mis sesiones");
      expect(place).not.toContain("Administrador");
    }
  });

  it("marks the emergency session in red in the phone's top bar itself, before any menu opens", async () => {
    const button = accountButton(await renderAdmin(emergencyActor()));

    expect(button).toMatch(/aria-hidden="true" class="[^"]*bg-destructive/);
    expect(button.replace(/<[^>]*>/g, "").trim()).toBe("Menú de cuenta: Emergencia");
  });

  it("takes no room at the top of the page: the session is not repeated in main", async () => {
    const main = (await renderAdmin(actor())).match(/<main[\s\S]*?<\/main>/)?.[0] ?? "";

    expect(main).toContain("contenido");
    expect(main).not.toContain("Cerrar sesión");
  });
});

describe("the navigation rail and the phone's tab bar", () => {
  const SECTIONS = [
    ["/admin", "Inicio"],
    ["/admin/events", "Actividades"],
    ["/admin/news", "Novedades"],
    ["/admin/foro/reportes", "Foro"],
    ["/admin/faqs", "La página"],
    ["/admin/ajustes", "Ajustes"],
  ];

  it.each(["ADMIN", "EDITOR"] as const)("offers %s the six sections in the rail, under the brand", async (role) => {
    const html = await renderAdmin(actor({ role }));

    expect(linksOf(rail(html))[0]).toEqual(["/admin", "ASO Computación"]);
    expect(linksOf(railNav(html))).toEqual(SECTIONS);
  });

  it("names the brand link, the way to Inicio", async () => {
    expect(rail(await renderAdmin(actor()))).toContain('aria-label="ASO Computación, inicio de la administración"');
  });

  it("opens the palette from the rail on every page, with a tooltip that says so and its key", async () => {
    const button = rail(await renderAdmin(actor())).match(/<button [^>]*aria-haspopup="dialog"[\s\S]*?<\/button>/)?.[0] ?? "";

    expect(button).toContain('title="Buscar o crear (Ctrl K)"');
    expect(button).toContain('aria-keyshortcuts="Control+K Meta+K"');
    expect(button.replace(/<kbd aria-hidden[\s\S]*?<\/kbd>/, "").replace(/<[^>]*>/g, "").trim()).toBe("Buscar o crear");
  });

  it("marks the current section, in the rail and in the bar", async () => {
    const html = await renderAdmin(actor());

    for (const nav of [railNav(html), tabBar(html)]) {
      expect(nav.match(/aria-current="page"/g)).toHaveLength(1);
      expect(nav).toMatch(/<a [^>]*href="\/admin"[^>]*aria-current="page"|<a [^>]*aria-current="page"[^>]*href="\/admin"/);
    }
  });

  it("gives the phone the same six, the last two behind «Más»", async () => {
    const bar = tabBar(await renderAdmin(actor({ role: "EDITOR" })));
    const [inSight = "", behind = ""] = bar.split("<button");

    expect(linksOf(inSight)).toEqual(SECTIONS.slice(0, 4));
    expect(behind).toContain('aria-expanded="false"');
    expect(linksOf(behind).map(([href]) => href)).toEqual(SECTIONS.slice(4).map(([href]) => href));
    expect(behind).toMatch(/<ul [^>]*hidden=""/);
  });

  it("counts the open reports beside «Foro», in words for a screen reader", async () => {
    reportsMock.mockResolvedValue({ total: 3 });
    const html = await renderAdmin(actor());

    for (const nav of [railNav(html), tabBar(html)]) expect(linksOf(nav)).toContainEqual(["/admin/foro/reportes", "Foro3 por revisar"]);
  });

  it("shows no number, and the whole panel, when the report queue cannot be read", async () => {
    reportsMock.mockRejectedValue(new Error("down"));
    const html = await renderAdmin(actor());

    expect(html).toContain("contenido");
    expect(html).not.toContain("por revisar");
  });

  it("hides the tab bar and the top bar from the desktop breakpoint", async () => {
    const html = await renderAdmin(actor());

    expect(tabBar(html)).toContain("lg:hidden");
    expect(topBar(html).match(/<header[^>]*>/)?.[0]).toContain("lg:hidden");
  });

  it("gives the phone's top bar the logo (Inicio) and the name of the page's section", async () => {
    const bar = topBar(await renderAdmin(actor()));

    expect(bar).toMatch(/<a [^>]*href="\/admin"[^>]*aria-label="ASO Computación, inicio de la administración"|<a [^>]*aria-label="ASO Computación, inicio de la administración"[^>]*href="\/admin"/);
    expect(bar).toContain(">Inicio<");
  });
});

describe("the identity chip in the forum top bar", () => {
  it("names the signed-in member with the student role", async () => {
    cookiesMock.mockResolvedValue((await forumMemberJar({ displayName: "Daniela P." })).jar);

    const bar = topBar(await renderForum());

    expect(bar).toContain("Foro");
    expect(bar).toContain("Daniela P.");
    expect(bar).toContain("Estudiante UNL");
    expect(bar).toContain(">DP<");
    expect(bar).toContain("Cerrar sesión");
  });

  it("shows a visitor no account menu", async () => {
    const bar = topBar(await renderForum());

    expect(bar).toContain("Foro");
    expect(bar).not.toContain("aria-haspopup");
    expect(bar).not.toContain("Cerrar sesión");
    expect(bar).not.toContain("Estudiante UNL");
  });
});
