import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../../../app/admin");
const RAW_STYLES = [
  "text-[1.3125rem] font-semibold",
  "text-[1.3125rem] leading-tight font-semibold",
];

const SCREENS = [
  "page.tsx",
  "_components/editor-split.tsx",
  "_components/single-image-panel.tsx",
  "events/page.tsx",
  "events/_components/photo-gallery.tsx",
  "papelera/page.tsx",
  "registro/page.tsx",
  "sesiones/page.tsx",
  "usuarios/page.tsx",
  "registrations/_components/event-list.tsx",
  "registrations/_components/people-pane.tsx",
];

describe("section headings", () => {
  it.each(SCREENS)("%s uses the shared SectionTitle, not its own copy of the style", (file) => {
    const source = readFileSync(path.join(ROOT, file), "utf8");

    expect(source).toMatch(/import \{ SectionTitle \} from ".*section-title"/);
    for (const style of RAW_STYLES) expect(source).not.toContain(style);
    // The record titles of the list cards used to carry their own display style.
    expect(source).not.toMatch(/<h2 className="font-display/);
  });
});
