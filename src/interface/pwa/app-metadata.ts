import type { Metadata } from "next";

type AppMetadata = Required<Pick<Metadata, "manifest" | "appleWebApp">> & { icons: { icon: string; apple: string } };

/**
 * The opaque status bar («default»): iOS keeps it readable in both themes and starts the page below it. The
 * translucent one would lay the sticky headers, which have no top inset, under the clock.
 */
const appleWebApp = (title: string) => ({ capable: true, title, statusBarStyle: "default" }) as const;

/** What the pages of each installable app add to their metadata; the manifests are static files in `public/`. */
export const FORUM_APP: AppMetadata = {
  manifest: "/foro.webmanifest",
  icons: { icon: "/icons/forum-48.png", apple: "/icons/forum-apple-180.png" },
  appleWebApp: appleWebApp("Foro ASO"),
};

export const ADMIN_APP: AppMetadata = {
  manifest: "/admin.webmanifest",
  icons: { icon: "/icons/admin-48.png", apple: "/icons/admin-apple-180.png" },
  appleWebApp: appleWebApp("Admin ASO"),
};
