import type { ReactNode } from "react";

import { LANDING_URL } from "@/interface/public/landing-site";

import { SitePill } from "../../_components/site-pill";

// The public site the forum belongs to (the landing): the pill leads back to its home and its registrations section.
const SITE_LINKS = [
  { href: `${LANDING_URL}/`, label: "Inicio" },
  { href: `${LANDING_URL}/#inscripciones`, label: "Inscripciones" },
];

/** The forum's header on every forum page (S12, artboard «A · Índice editorial»): the site pill with «Foro» current and, for a member, the account menu. */
export function ForumHeader({ account }: { account?: ReactNode }) {
  return (
    <SitePill section="Foro" homeHref="/foro" homeLabel="Foro de ASO Computación, inicio" siteLinks={SITE_LINKS}>
      {account}
    </SitePill>
  );
}
