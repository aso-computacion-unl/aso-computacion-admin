import type { Metadata } from "next";
import type { ReactNode } from "react";

import { getRegistrationAccess } from "@/interface/forum/event-registration-read";
import { LANDING_URL } from "@/interface/public/landing-site";

import { SitePill } from "../_components/site-pill";

import { RegistrationHeaderAccess } from "./_components/header-access";
import "./inscripciones.css";

export const metadata: Metadata = {
  title: { default: "Inscripción — ASO Computación", template: "%s — ASO Computación" },
  description: "Inscripción a los eventos de ASO Computación.",
  robots: { index: false, follow: false },
};

const SITE_LINKS = [{ href: `${LANDING_URL}/`, label: "Inicio", wide: true }];

/**
 * The registrations' own shell, apart from the forum's (D8): a public section anyone can open from the landing, with
 * the white bar («Inscripciones» current, whose brand leads to the list of events) and the account in it (S1, S2).
 * Each page brings its own ground from edge to edge, lined up with the bar (`--ins-gutter`).
 */
export default async function RegistrationLayout({ children }: { children: ReactNode }) {
  const access = await getRegistrationAccess();

  return (
    <div className="min-h-screen">
      <a href="#registration-main" className="fixed top-[-4rem] left-3 z-100 rounded-full bg-action px-5 py-3 font-semibold text-on-action focus:top-3">
        Saltar al contenido
      </a>

      <SitePill section="Inscripciones" homeHref="/inscripciones" homeLabel="ASO Computación Inscripciones, inicio" siteLinks={SITE_LINKS}>
        <RegistrationHeaderAccess member={access.member} loginAvailable={access.loginAvailable} />
      </SitePill>

      <main id="registration-main" className="ins-main">
        {children}
      </main>
    </div>
  );
}
