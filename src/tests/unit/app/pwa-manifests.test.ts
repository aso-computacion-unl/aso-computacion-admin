import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), usePathname: vi.fn(), useSearchParams: vi.fn(), useRouter: vi.fn() }));
vi.mock("@/interface/auth/require-page-session", () => ({ requirePageSession: vi.fn() }));
vi.mock("@/interface/auth/actions", () => ({ login: vi.fn(), logout: vi.fn() }));
vi.mock("@/interface/auth/report-auth-config", () => ({ reportAuthConfigProblems: vi.fn() }));

import { metadata as adminMetadata } from "../../../../app/admin/layout";
import { metadata as forumMetadata } from "../../../../app/foro/layout";
import { metadata as rootMetadata } from "../../../../app/layout";
import { metadata as loginMetadata } from "../../../../app/login/page";
import { config } from "../../../../proxy";
import { THEME_COLOR } from "@/interface/theme/theme";

import { matcherCovers } from "../middleware/support";

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

interface Manifest {
  id: string;
  name: string;
  short_name: string;
  description: string;
  lang: string;
  dir: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: ManifestIcon[];
  shortcuts: { name: string; url: string }[];
}

const publicFile = (url: string) => path.join(process.cwd(), "public", url);
const readManifest = (url: string) => JSON.parse(readFileSync(publicFile(url), "utf8")) as Manifest;

/** Width and height from the PNG's header, "WxH" as a manifest writes them. */
function pngSize(url: string): string {
  const png = readFileSync(publicFile(url));

  expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");

  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

const APPS = [
  { app: "forum", url: "/foro.webmanifest", start: "/foro", color: THEME_COLOR.dark, metadata: [forumMetadata] },
  { app: "admin", url: "/admin.webmanifest", start: "/admin", color: THEME_COLOR.light, metadata: [adminMetadata, loginMetadata] },
];

describe.each(APPS)("the $app app", ({ url, start, color, metadata }) => {
  const manifest = readManifest(url);

  it("opens standalone at its own start, with the whole origin in scope because the sign-ins live outside it", () => {
    expect(manifest).toMatchObject({ id: start, start_url: start, scope: "/", display: "standalone", lang: "es", dir: "ltr" });
    expect(manifest.name && manifest.short_name && manifest.description).toBeTruthy();
    // Launchers cut a longer label.
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
  });

  it("takes its colours from the theme", () => {
    expect(manifest.background_color).toBe(color);
    expect(manifest.theme_color).toBe(color);
  });

  it("has the 192 and 512 icons and a separate maskable one, each a PNG of the size it declares", () => {
    expect(manifest.icons.map(({ sizes, purpose = "any" }) => `${sizes} ${purpose}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
    expect(new Set(manifest.icons.map(({ src }) => src)).size).toBe(3);

    for (const icon of manifest.icons) {
      expect(icon.type).toBe("image/png");
      expect(pngSize(icon.src)).toBe(icon.sizes);
    }
  });

  it("is linked, with its favicon and Apple icon, by the pages it is installed from", () => {
    for (const { manifest: linked, icons, appleWebApp } of metadata) {
      const { icon, apple } = icons as { icon: string; apple: string };

      expect(linked).toBe(url);
      expect(pngSize(icon)).toBe("48x48");
      expect(pngSize(apple)).toBe("180x180");
      // The opaque bar: a translucent one would lay the page under it, and the sticky headers have no top inset.
      expect(appleWebApp).toEqual({ capable: true, title: manifest.short_name, statusBarStyle: "default" });
    }
  });
});

describe("the two apps on one origin", () => {
  const [forum, admin] = APPS.map(({ url }) => readManifest(url)) as [Manifest, Manifest];

  it("are told apart by id, name and icons", () => {
    expect(forum.id).not.toBe(admin.id);
    expect(forum.short_name).not.toBe(admin.short_name);

    for (const { src } of forum.icons) expect(admin.icons.map((icon) => icon.src)).not.toContain(src);
  });

  it("offer the board's frequent tasks and the forum's solved threads as shortcuts", () => {
    expect(admin.shortcuts.map(({ name, url }) => [name, url])).toEqual([
      ["Nuevo evento", "/admin/events/new"],
      ["Inscripciones", "/admin/registrations"],
      ["Reportes del foro", "/admin/foro/reportes"],
    ]);
    expect(forum.shortcuts.map(({ name, url }) => [name, url])).toEqual([["Hilos resueltos", "/foro?estado=resueltos"]]);
  });

  it("leave the other pages, the registrations among them, without a manifest", () => {
    expect(rootMetadata.manifest).toBeUndefined();
    expect(rootMetadata.appleWebApp).toBeUndefined();
  });

  it.each(["/foro.webmanifest", "/admin.webmanifest", "/sw.js", "/offline.html", "/icons/admin-192.png"])("serve %s without the session check", (file) => {
    expect(matcherCovers(config.matcher, file)).toBe(false);
  });
});
