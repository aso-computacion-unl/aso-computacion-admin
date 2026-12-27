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

const SITE_LINKS = [{ href: `${LANDING_URL}/`, label: "Inicio" }];

/**
 * The registrations' own shell, apart from the forum's (D8): a public section anyone can open from the landing, with
 * the landing's floating pill («Inscripciones» current, whose brand leads to the list of events) and the landing's
 * content width. The list and the event's page share it, and none of it says "Foro" or links into it.
 * The pill stays in view while the list scrolls (S3); on the list it carries the optional UNL access (S1, S2).
 */
export default async function RegistrationLayout({ children }: { children: ReactNode }) {
  const access = await getRegistrationAccess();

  return (
    <div className="min-h-screen">
      <a href="#registration-main" className="fixed top-[-4rem] left-3 z-100 rounded bg-action px-4 py-2.5 font-bold text-on-action focus:top-3">
        Saltar al contenido
      </a>

      <SitePill section="Inscripciones" homeHref="/inscripciones" homeLabel="ASO Computación Inscripciones, inicio" siteLinks={SITE_LINKS}>
        <RegistrationHeaderAccess member={access.member} loginAvailable={access.loginAvailable} />
      </SitePill>

      {/* Clipped sideways: a torn-off stub hangs tilted past its column (see .ticket-stub). */}
      <main id="registration-main" className="mx-auto w-full max-w-[90rem] overflow-x-clip pr-[max(clamp(1.25rem,4.4vw,4rem),env(safe-area-inset-right))] pl-[max(clamp(1.25rem,4.4vw,4rem),env(safe-area-inset-left))] pt-[clamp(1.5rem,2.6vw,2.5rem)] pb-16">
        {children}
      </main>
    </div>
  );
}
