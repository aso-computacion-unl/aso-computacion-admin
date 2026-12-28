import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => (...names: string[]) => Object.fromEntries(names.map((name) => [name, vi.fn()])));

vi.mock("@/interface/auth/require-page-session", () => ({ requirePageSession: vi.fn(async () => ({ kind: "user", role: "ADMIN", name: "Ana Pérez" })) }));
vi.mock("@/interface/admin/faqs/actions", () => actions("createFaq"));
vi.mock("@/interface/admin/commands/actions", () => actions("createCommand"));
vi.mock("@/interface/admin/pillars/actions", () => actions("createPillar"));
vi.mock("@/interface/admin/socials/actions", () => actions("createSocialLink"));
vi.mock("@/interface/admin/board/actions", () => actions("createBoardMember"));
vi.mock("@/interface/admin/sponsors/actions", () => actions("createSponsor"));
vi.mock("@/interface/admin/events/actions", () => actions("createEvent"));
vi.mock("@/interface/admin/news/actions", () => actions("createNewsItem"));
vi.mock("@/interface/admin/settings/actions", () => actions("updateSiteSettings"));

import { FormLayout } from "../../../../app/admin/_components/form-layout";
import { Field } from "../../../../app/admin/_components/form-parts";
import NewBoardMemberPage from "../../../../app/admin/board/new/page";
import NewCommandPage from "../../../../app/admin/commands/new/page";
import NewEventPage from "../../../../app/admin/events/new/page";
import NewFaqPage from "../../../../app/admin/faqs/new/page";
import NewNewsPage from "../../../../app/admin/news/new/page";
import NewPillarPage from "../../../../app/admin/pillars/new/page";
import AdminSettingsPage from "../../../../app/admin/settings/page";
import NewSocialLinkPage from "../../../../app/admin/socials/new/page";
import NewSponsorPage from "../../../../app/admin/sponsors/new/page";

vi.mock("@/interface/admin/settings/settings-admin-read", () => ({ getAdminSiteSettings: vi.fn().mockResolvedValue({ tagline: "t", description: "d", about: "a" }) }));

const frame = { backHref: "/admin/faqs", backLabel: "Volver a preguntas", title: "Nueva pregunta", status: "Borrador" };
const render = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(FormLayout, { ...frame, ...props, children: createElement("p", null, "form") } as never));

describe("FormLayout", () => {
  it("opens with the page header: back link, title and status", () => {
    const html = render({});

    expect(html).toContain('data-slot="page-header"');
    expect(html).toContain("Volver a preguntas");
    expect(html).toContain("Borrador");
  });

  it("is one column with no reserved side column when the form has nothing to put beside it", () => {
    const html = render({});

    expect(html).toContain('data-layout="single"');
    expect(html).not.toContain('data-slot="form-aside"');
  });

  it("puts media or a preview in a side column, below the form on a phone", () => {
    const html = render({ aside: createElement("p", null, "foto") });

    expect(html).toContain('data-layout="split"');
    expect(html).toMatch(/data-slot="form-aside"[^>]*>.*foto/);
    expect(html.indexOf("form")).toBeLessThan(html.indexOf("foto"));
  });

  it("holds the head and the form in one frame, so both share one left edge", () => {
    const html = render({});

    expect(html.indexOf('data-slot="page-frame"')).toBeLessThan(html.indexOf('data-slot="page-header"'));
    expect(html.match(/<div[^>]*data-slot="page-frame"[^>]*>/)?.[0]).not.toContain("max-w");
  });

  it("keeps a field's hint and help at a readable measure when the form fills the page", () => {
    const html = renderToStaticMarkup(createElement(Field, { label: "Cupos", hint: "Vacío: sin límite.", help: "Cuántas personas." } as never, ((control: object) => createElement("input", control)) as never));

    expect(html.match(/max-w-\[68ch\]/g)).toHaveLength(2);
  });
});

describe("every create page ends in the same save bar", () => {
  const pages = [
    ["faqs", NewFaqPage],
    ["commands", NewCommandPage],
    ["pillars", NewPillarPage],
    ["socials", NewSocialLinkPage],
    ["board", NewBoardMemberPage],
    ["sponsors", NewSponsorPage],
    ["events", NewEventPage],
    ["news", NewNewsPage],
  ] as const;

  it.each(pages)("%s", (_name, Page) => {
    const html = renderToStaticMarkup(createElement(Page));

    expect(html).toContain('data-slot="action-bar"');
    expect(html.match(/type="submit"/g)).toHaveLength(1);
  });
});

describe("the news editor has a publish panel; the site texts' read view has none", () => {
  it("lays the news form out in two zones", () => {
    expect(renderToStaticMarkup(createElement(NewNewsPage))).toContain('data-slot="publish-side"');
  });

  it("shows the site texts to read, with no form to save", async () => {
    const settings = renderToStaticMarkup(await AdminSettingsPage());

    expect(settings).not.toContain('data-slot="publish-side"');
    expect(settings).not.toContain('type="submit"');
  });
});
