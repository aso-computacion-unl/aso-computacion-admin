import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => (...names: string[]) => Object.fromEntries(names.map((name) => [name, vi.fn()])));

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

const frame = { backHref: "/admin/faqs", backLabel: "Volver a preguntas", title: "Nueva pregunta", status: "sin guardar" };
const render = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(FormLayout, { ...frame, ...props, children: createElement("p", null, "form") } as never));

describe("FormLayout", () => {
  it("opens with the page header: back link, title and status", () => {
    const html = render({});

    expect(html).toContain('data-slot="page-header"');
    expect(html).toContain("Volver a preguntas");
    expect(html).toContain("sin guardar");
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

  it("fills the page with a form that has no side column too: no narrow centered column (form-modals S3)", () => {
    const html = render({});
    const frame = html.match(/<div[^>]*data-slot="page-frame"[^>]*>/)?.[0] ?? "";

    expect(frame).toContain('data-width="fill"');
    expect(frame).not.toContain("mx-auto");
    expect(frame).not.toContain("max-w");
    // The header lives inside the frame, so the title and the form share one left edge.
    expect(html.indexOf('data-slot="page-frame"')).toBeLessThan(html.indexOf('data-slot="page-header"'));
  });

  it("keeps a field's hint and help at a readable measure when the form fills the page", () => {
    const html = renderToStaticMarkup(createElement(Field, { label: "Cupos", hint: "Vacío: sin límite.", help: "Cuántas personas." } as never, ((control: object) => createElement("input", control)) as never));

    expect(html.match(/max-w-\[68ch\]/g)).toHaveLength(2);
  });

  it("lets a form with a side column fill the page: a flexible form column beside a fixed side column", () => {
    const html = render({ aside: createElement("p", null, "foto") });
    const frame = html.match(/<div[^>]*data-slot="page-frame"[^>]*>/)?.[0] ?? "";
    const formColumn = html.match(/<div[^>]*data-slot="form-column"[^>]*>/)?.[0] ?? "";
    const columns = html.match(/<div[^>]*data-layout="split"[^>]*>/)?.[0] ?? "";

    expect(frame).toContain('data-width="fill"');
    expect(frame).not.toContain("max-w");
    expect(formColumn).not.toContain("max-w");
    expect(columns).toContain("xl:grid-cols-[minmax(0,1fr)_26rem]");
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
    expect(html).not.toContain("border-l-2");
  });
});

describe("the news editor has a publish panel; the site texts' read view has none", () => {
  it("lays the news form out in two zones: it fills the frame and has the publish panel", () => {
    const news = renderToStaticMarkup(createElement(NewNewsPage));
    const frame = news.match(/<div[^>]*data-slot="page-frame"[^>]*>/)?.[0] ?? "";

    expect(frame).toContain('data-width="fill"');
    expect(news).toContain('data-slot="publish-side"');
    expect(news).toContain("lg:top-22");
  });

  it("does the same for the site settings", async () => {
    const settings = renderToStaticMarkup(await AdminSettingsPage());

    expect(settings).toContain('data-layout="single"');
    expect(settings).not.toContain("lg:top-22");
  });
});
