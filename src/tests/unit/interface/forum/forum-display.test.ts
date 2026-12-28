import { describe, expect, it, vi } from "vitest";

import { SEARCH_MAX_LENGTH } from "@/interface/admin/list-params";
import { formatAbsoluteTime, formatRelativeTime, initialsOf, parseForumSearch, parsePageParam, parseThreadFilter } from "@/interface/forum/forum-display";
import { postExcerpt } from "@/interface/forum/forum-excerpt";
import { ADVERSARIAL_LENGTH, expectLinear } from "@/tests/support/linear-time";

const NOW = new Date("2026-10-26T15:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("formatRelativeTime", () => {
  it.each([
    [0, "hace un momento"],
    [45_000, "hace un momento"],
    [MINUTE, "hace 1 min"],
    [12 * MINUTE, "hace 12 min"],
    [59 * MINUTE, "hace 59 min"],
    [HOUR, "hace 1 h"],
    [23 * HOUR, "hace 23 h"],
    [DAY, "ayer"],
    [47 * HOUR, "ayer"],
    [2 * DAY, "hace 2 d"],
    [29 * DAY, "hace 29 d"],
  ])("says how long ago for %i ms", (elapsed, expected) => {
    expect(formatRelativeTime(ago(elapsed), NOW)).toBe(expected);
  });

  it("falls back to the date, in Ecuador's time zone, after a month", () => {
    expect(formatRelativeTime(new Date("2026-08-01T03:00:00Z"), NOW)).toBe("31 jul 2026");
  });

  it("treats a date slightly in the future (clock skew) as just now", () => {
    expect(formatRelativeTime(new Date(NOW.getTime() + 5 * MINUTE), NOW)).toBe("hace un momento");
  });
});

describe("formatRelativeTime after a month, over the shapes ICU data gives a date", () => {
  /** Loads the module against a date formatter that answers `formatted`, whatever the ICU build says. */
  async function relativeTimeOf(formatted: string): Promise<string> {
    vi.resetModules();
    vi.stubGlobal("Intl", Object.assign(Object.create(Intl), { DateTimeFormat: class { format = () => formatted; formatToParts = () => []; } }));

    try {
      const { formatRelativeTime: format } = await import("@/interface/forum/forum-display");

      return format(new Date("2026-01-01T00:00:00Z"), NOW);
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  }

  it.each([
    ["26 oct 2026", "26 oct 2026"],
    ["26 oct. 2026", "26 oct 2026"],
    ["26 sept. 2026", "26 sept 2026"],
    ["26 de oct. de 2026", "26 oct 2026"],
    ["26 de octubre de 2026", "26 octubre 2026"],
    ["26   de   octubre   de   2026", "26 octubre 2026"],
    ["26\u00a0de\u00a0octubre\u00a0de\u00a02026", "26 octubre 2026"],
    ["26\tde\noctubre\u2028de\u20292026", "26 octubre 2026"],
    ["de octubre", "de octubre"],
    ["octubre de", "octubre de"],
    ["octubre de ", "octubre "],
    ["a de b", "a b"],
    ["a de de b", "a de b"],
    ["a de de de b", "a de b"],
    ["a de b de c", "a b c"],
    ["a  de  de  b", "a de  b"],
    ["ade b", "ade b"],
    ["a dex", "a dex"],
    ["a  b", "a  b"],
    ["ene.. feb...", "ene feb"],
    ["", ""],
  ])("turns %j into %j", async (formatted, expected) => {
    expect(await relativeTimeOf(formatted)).toBe(expected);
  });

  it("stays fast on a very long run of whitespace", async () => {
    const formatted = `26${" ".repeat(ADVERSARIAL_LENGTH)}oct`;
    vi.resetModules();
    vi.stubGlobal("Intl", Object.assign(Object.create(Intl), { DateTimeFormat: class { format = () => formatted; formatToParts = () => []; } }));

    try {
      const { formatRelativeTime: format } = await import("@/interface/forum/forum-display");

      expect(expectLinear(() => format(new Date("2026-01-01T00:00:00Z"), NOW))).toBe(formatted);
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});

describe("formatAbsoluteTime", () => {
  it("writes the full date and time in Ecuador's time zone", () => {
    expect(formatAbsoluteTime(new Date("2026-10-26T15:30:00Z"))).toBe("26 oct 2026, 10:30");
  });
});

describe("initialsOf", () => {
  it.each([
    ["Daniela P.", "DP"],
    ["Mateo", "M"],
    ["  ana   maría lópez ", "AM"],
    ["", "?"],
  ])("%j -> %j", (name, expected) => {
    expect(initialsOf(name)).toBe(expected);
  });
});

describe("parseThreadFilter", () => {
  it("accepts only the known tabs, and anything else is «Nuevas»", () => {
    expect(["populares", "sin-responder", "resueltos"].map((raw) => parseThreadFilter(raw))).toEqual(["popular", "unanswered", "solved"]);
    for (const raw of ["abiertos", undefined, ["resueltos"], "<script>", "constructor"]) expect(parseThreadFilter(raw)).toBe("recent");
  });
});

describe("postExcerpt", () => {
  it("is the words of a post in one line: no marks, no code block, a link by its text", () => {
    expect(postExcerpt("Tengo un **error** en `main`\n\n```c\nint x;\n```\n\n- uno\n- [dos](https://unl.edu.ec)")).toBe("Tengo un error en main uno dos");
    expect(postExcerpt("```\nsolo código\n```")).toBe("");
  });

  it("caps a long post", () => {
    expect(postExcerpt("palabra ".repeat(200)).length).toBeLessThanOrEqual(300);
  });
});

describe("parsePageParam", () => {
  it.each([
    [undefined, 1],
    ["3", 3],
    ["0", 1],
    ["-2", 1],
    ["2.5", 1],
    ["abc", 1],
    [["4"], 1],
    ["99999999999999999999", 1],
  ])("%j -> %i", (raw, expected) => {
    expect(parsePageParam(raw)).toBe(expected);
  });
});

describe("parseForumSearch", () => {
  it("trims, collapses spaces and drops control characters", () => {
    expect(parseForumSearch("  lista \n enlazada\u0000 ")).toBe("lista enlazada");
  });

  it("is no search under two characters, when missing or repeated", () => {
    for (const raw of [undefined, "", " a ", ["punteros", "otra"]]) expect(parseForumSearch(raw)).toBe("");
    expect(parseForumSearch("C#")).toBe("C#");
  });

  it("caps the length", () => {
    expect(parseForumSearch("a".repeat(5000))).toHaveLength(SEARCH_MAX_LENGTH);
  });
});
