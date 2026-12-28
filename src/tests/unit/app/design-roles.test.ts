import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { THEME_COLOR } from "@/interface/theme/theme";

const css = readFileSync("app/globals.css", "utf8");

/** The colours a block declares, `--color-` left out. */
function declared(opening: string): Map<string, string> {
  const start = css.indexOf(opening);
  const block = css.slice(start, css.indexOf("\n}", start));

  return new Map([...block.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((match) => [match[1]!, match[2]!]));
}

const light = declared("@theme {");
const blue = declared('[data-ground="blue"] {');
type Ground = "light" | "blue";

/** The hex a role ends in on a ground, through the roles it points at. What the blue ground does not restate keeps its light value, as in the browser. */
function role(name: string, ground: Ground = "light"): string {
  if (ground === "blue" && !blue.has(name)) return role(name);

  const value = (ground === "blue" ? blue : light).get(name);
  const next = value?.match(/^var\(--color-([\w-]+)\)$/)?.[1];

  if (next) return role(next, ground);
  if (!value || !/^#[0-9a-f]{6}$/.test(value)) throw new Error(`role ${name} is not a flat colour: ${value}`);

  return value;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;

    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];

  return (high + 0.05) / (low + 0.05);
}

const pairs = (texts: string[], surfaces: string[]) => texts.flatMap((text) => surfaces.map((surface) => [text, surface] as const));

describe("the colour roles (WCAG AA)", () => {
  it.each([
    ...pairs(["foreground", "muted-foreground", "link", "danger", "warning", "success"], ["background", "card", "muted", "field", "pale", "wash"]),
    ["danger", "danger-soft"],
    ["warning", "warning-soft"],
    ["success", "success-soft"],
    ["foreground", "line"],
    ["ink", "bracket"],
    ["blue-deep", "wash"],
    ["blue-deep", "wash-deep"],
    ["slate", "pale"],
    ["on-action", "action"],
    ["on-action", "action-hover"],
    ["destructive-foreground", "destructive"],
    ["destructive-foreground", "danger-deep"],
  ] as const)("%s reads on %s", (text, surface) => {
    expect(contrast(role(text), role(surface))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ...pairs(["foreground", "muted-foreground", "link", "danger", "warning", "success"], ["background", "card", "field"]),
    ["on-action", "action"],
    ["on-action", "action-hover"],
    ["destructive-foreground", "destructive"],
  ] as const)("%s reads on %s over a blue ground", (text, surface) => {
    expect(contrast(role(text, "blue"), role(surface, "blue"))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ...pairs(["input", "ring"], ["background", "card"]).map((pair) => [...pair, "light"] as const),
    ...pairs(["input", "ring", "action"], ["background"]).map((pair) => [...pair, "blue"] as const),
  ])("the %s edge shows on %s (3:1, %s ground)", (edge, surface, ground) => {
    expect(contrast(role(edge, ground), role(surface, ground))).toBeGreaterThanOrEqual(3);
  });

  /** What the screens still write until their own unit migrates them. */
  it.each([
    ...pairs(["mist", "sky", "error", "ok"], ["navy", "navy-lift", "card"]),
    ["on-tint-red", "tint-red"],
    ["on-tint-blue", "tint-blue"],
    ["on-tint-navy", "tint-navy"],
    ["success", "success-tint"],
    ["navy", "sky"],
    ["destructive-foreground", "signal"],
    ["paper", "deep"],
    ["paper", "deep-lift"],
  ] as const)("the old pair %s on %s still reads", (text, surface) => {
    expect(contrast(role(text), role(surface))).toBeGreaterThanOrEqual(4.5);
  });

  it("uses the approved palette, with no gold left", () => {
    expect(Object.fromEntries(["paper", "wash", "pale", "ink", "slate", "blue", "blue-deep"].map((name) => [name, role(name)]))).toEqual({
      paper: "#ffffff",
      wash: "#e3f4fc",
      pale: "#f2f8fc",
      ink: "#0a2a4d",
      slate: "#4a6078",
      blue: "#1b62d1",
      "blue-deep": "#144fae",
    });
    expect(css).not.toMatch(/--color-gold/);
  });

  it("keeps the three states apart from each other and from the text", () => {
    expect(new Set(["danger", "warning", "success", "foreground"].map((name) => role(name))).size).toBe(4);
  });
});

describe("the one colour scheme", () => {
  it("has no second theme: nothing reads a stored preference or the system's", () => {
    const shell = ["app/globals.css", "app/layout.tsx", "app/login/page.tsx", "app/admin/layout.tsx"].map((file) => readFileSync(file, "utf8")).join("\n");

    expect(shell).not.toMatch(/data-theme|dataset\.theme|prefers-color-scheme|aso-theme|localStorage/);
    expect(css).toMatch(/color-scheme: light;/);
  });

  it("paints the browser's chrome in the white of the bar", () => {
    expect(THEME_COLOR).toBe(role("paper"));
  });
});
