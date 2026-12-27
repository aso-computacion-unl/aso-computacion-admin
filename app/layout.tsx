import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";

import { ADMIN_APP } from "@/interface/pwa/app-metadata";
import { THEME_COLOR } from "@/interface/theme/theme";

import { NavigationProgress } from "./_components/navigation-progress";
import "./globals.css";

export const metadata: Metadata = {
  title: "ASO Computación — Admin",
  description: "Content administration for ASO Computación.",
  robots: { index: false, follow: false },
  // Only the favicon: a page that is not part of an installable app links no manifest.
  icons: { icon: ADMIN_APP.icons.icon },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
        {/* Beside the page, never around it: a boundary around it would hold back the refresh after a server action. */}
        <Suspense>
          <NavigationProgress />
        </Suspense>
      </body>
    </html>
  );
}
