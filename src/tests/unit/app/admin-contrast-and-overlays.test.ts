import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/admin" }));

vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

import { TabBar } from "../../../../app/admin/_components/admin-nav";
import { WindowBadge } from "../../../../app/admin/_components/window-badge";
import { ToastProvider } from "../../../../app/admin/_components/toast";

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

  it("an expired window badge is a red fill with light text; a scheduled one keeps the link colour", () => {
    const expired = renderToStaticMarkup(createElement(WindowBadge, { badge: { label: "Vencido", detail: "desde el 1 oct" } }));
    const scheduled = renderToStaticMarkup(createElement(WindowBadge, { badge: { label: "Programado", detail: "desde el 9 nov" } }));

    expect(expired).toMatch(/bg-signal[^"]*text-destructive-foreground|text-destructive-foreground[^"]*bg-signal/);
    expect(scheduled).toContain("text-sky");
  });

  it("the emergency badge in the sessions list is a red fill with light text", () => {
    expect(read("app/admin/sesiones/page.tsx")).toMatch(/bg-signal[^"]*text-destructive-foreground[^>]*>emergencia/);
  });
});

describe("typography", () => {
  it("sets titles in Alfa Slab One and everything else in Schibsted Grotesk", () => {
    expect(css).toMatch(/--font-display:\s*"Alfa Slab One"/);
    expect(css).toMatch(/--font-sans:\s*"Schibsted Grotesk Variable"/);
    expect(css).toMatch(/@import "@fontsource\/alfa-slab-one\/latin\.css"/);
    expect(css).toMatch(/@import "@fontsource-variable\/schibsted-grotesk\/wght\.css"/);
    expect(css).toMatch(/body\s*{[^}]*font-family:\s*var\(--font-sans\)/);
  });

  it("draws the display face only at its one weight, never a bold or a width the browser would fake", () => {
    const heavier = ["app", "components"].flatMap(sourceFiles).filter((file) => /font-display[^"`]*\bfont-(?:medium|semibold|bold|extrabold|black|light|\[\d)|font-stretch/.test(read(file)));

    expect(css).toMatch(/@utility font-display \{[^}]*font-weight: 400;[^}]*font-synthesis: none;/);
    expect(heavier).toEqual([]);
  });

  it("has no monospaced label: the old name is the text face", () => {
    expect(css).toMatch(/--font-mono: var\(--font-sans\);/);
  });
});

describe("the phone's tab bar", () => {
  const bar = () => renderToStaticMarkup(createElement(TabBar, { role: "EDITOR" }));

  it("is one row of five tabs (Inicio and the four areas), each an icon in a pill above its label, and a modal sheet is no longer part of it", () => {
    const html = bar();

    expect(html.match(/<a /g)?.length).toBe(5);
    expect(html.match(/<svg /g)?.length).toBe(5);
    expect(html).toContain("grid-cols-5");
    expect(html).not.toContain("<dialog");
    expect(html).not.toContain("backdrop:");
  });

  it("is the rail's blue, floats 12px above the safe area with the card radius, and hides from the desktop breakpoint up", () => {
    const html = bar();

    expect(html).toContain("bg-deep");
    expect(html).toContain("rounded-card");
    expect(html).toContain("left-[max(0.75rem,env(safe-area-inset-left))]");
    expect(html).toContain("right-[max(0.75rem,env(safe-area-inset-right))]");
    expect(html).toContain("bottom-[calc(0.75rem+env(safe-area-inset-bottom))]");
    expect(html).toContain("lg:hidden");
  });

  it("marks Inicio as current on the home, and the area of the page elsewhere", () => {
    expect(bar().match(/aria-current="page"/g)?.length).toBe(1);
    expect(bar()).toMatch(/<a [^>]*href="\/admin"[^>]*aria-current="page"|<a [^>]*aria-current="page"[^>]*href="\/admin"/);

    nav.pathname = "/admin/events/abc/registrations";

    const html = bar();

    nav.pathname = "/admin";
    expect(html.match(/aria-current="page"/g)?.length).toBe(1);
    expect(html).toMatch(/<a [^>]*href="\/admin\/registrations"[^>]*aria-current="page"|<a [^>]*aria-current="page"[^>]*href="\/admin\/registrations"/);
  });
});

describe("the toast", () => {
  it("sits below the 56 px top bar on desktop", () => {
    const bar = Number(read("app/_components/app-top-bar.tsx").match(/\bh-(\d+)\b/)?.[1]);
    const html = renderToStaticMarkup(createElement(ToastProvider, null, null));
    const top = Number(html.match(/\blg:top-(\d+)\b/)?.[1]);

    expect(bar * 0.25).toBe(3.5);
    expect(top).toBeGreaterThan(bar);
    expect(html).not.toContain("lg:top-6");
  });

  it("stacks under the top bar, so the open identity menu is never covered by it", () => {
    const bar = Number(read("app/_components/app-top-bar.tsx").match(/\bz-(\d+)\b/)?.[1]);
    const html = renderToStaticMarkup(createElement(ToastProvider, null, null));
    const toast = Number(html.match(/\bz-(\d+)\b/)?.[1]);

    expect(toast).toBeLessThan(bar);
  });
});
