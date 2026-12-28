import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/admin" }));

vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

import { TabBar } from "../../../../app/admin/_components/admin-nav";
import { WindowBadge } from "../../../../app/admin/_components/window-badge";

const read = (path: string) => readFileSync(path, "utf8");
const css = read("app/globals.css");
const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);

    return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith(".tsx") ? [path] : [];
  });

describe("red (every pair is computed in design-roles.test.ts)", () => {
  it("no admin component uses the signal fill as text colour", () => {
    const files = [
      "app/admin/_components/bulk-selection.tsx",
      "app/admin/_components/reorderable-list.tsx",
      "app/admin/_components/window-badge.tsx",
      ...sourceFiles("app/admin/papelera"),
      ...sourceFiles("app/admin/sesiones"),
    ];

    expect(files.filter((file) => /(^|[\s"'`:])text-signal\b/.test(read(file)))).toEqual([]);
  });

  it("an expired window badge is red; a scheduled one is not", () => {
    const expired = renderToStaticMarkup(createElement(WindowBadge, { badge: { label: "Vencido", detail: "desde el 1 oct" } }));
    const scheduled = renderToStaticMarkup(createElement(WindowBadge, { badge: { label: "Programado", detail: "desde el 9 nov" } }));

    expect(expired).toMatch(/data-tone="danger"|text-danger/);
    expect(scheduled).not.toMatch(/data-tone="danger"|text-danger/);
  });

  it("the emergency session in the list of sessions is red", () => {
    expect(read("app/admin/sesiones/page.tsx")).toMatch(/data-tone="danger">\s*emergencia/);
  });
});

describe("typography", () => {
  it("sets everything in Sora", () => {
    expect(css).toMatch(/--font-sans:\s*"Sora Variable"/);
    expect(css).toMatch(/--font-display:\s*var\(--font-sans\)/);
    expect(css).toMatch(/@import "@fontsource-variable\/sora\/wght\.css"/);
    expect(css).toMatch(/body\s*{[^}]*font-family:\s*var\(--font-sans\)/);
  });

  it("draws every title at the one weight of the utility", () => {
    const heavier = ["app", "components"].flatMap(sourceFiles).filter((file) => /font-display[^"`]*\bfont-(?:medium|semibold|bold|extrabold|black|light|\[\d)|font-stretch/.test(read(file)));

    expect(css).toMatch(/@utility font-display \{[^}]*font-weight: 600;/);
    expect(heavier).toEqual([]);
  });

  it("has no monospaced label: the old name is the text face", () => {
    expect(css).toMatch(/--font-mono: var\(--font-sans\);/);
  });
});

describe("the phone's tab bar", () => {
  const bar = () => renderToStaticMarkup(createElement(TabBar, { role: "EDITOR", openReports: 0 }));
  const current = (html: string) => [...html.matchAll(/<a [^>]*>/g)].map(([tag]) => tag).filter((tag) => tag.includes('aria-current="page"'));

  it("marks Inicio as current on the home, and the section of the page elsewhere", () => {
    expect(current(bar())).toEqual([expect.stringContaining('href="/admin"')]);

    nav.pathname = "/admin/events/abc/registrations";

    const html = bar();

    nav.pathname = "/admin";
    expect(current(html)).toEqual([expect.stringContaining('href="/admin/events"')]);
  });

  it("lights «Más» when the page's section is behind it", () => {
    nav.pathname = "/admin/board";

    const html = bar();

    nav.pathname = "/admin";
    expect(html).toMatch(/<button [^>]*data-current=""/);
    expect(bar()).not.toContain("data-current");
  });
});
