import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { LANDING_URL } from "@/interface/public/landing-site";

import { SitePill } from "../../_components/site-pill";

// The public site the forum belongs to (the landing): the pill leads back to its home and its registrations section.
const SITE_LINKS: ReadonlyArray<{ href: string; label: string; icon: IconName; wide?: boolean }> = [
  { href: `${LANDING_URL}/`, label: "Inicio", icon: "home", wide: true },
  { href: `${LANDING_URL}/#inscripciones`, label: "Inscripciones", icon: "events" },
];

/** The pill's site links as rows of the account menu, below lg: there the pill folds them, and the installed app has no address bar. */
export function ForumSiteLinks() {
  return SITE_LINKS.map(({ href, label, icon }) => (
    <Button key={label} asChild variant="quiet" className="w-full justify-start lg:hidden">
      <a href={href}>
        <Icon name={icon} />
        {label}
      </a>
    </Button>
  ));
}

/** The forum's header on every forum page (S12, artboard «A · Índice editorial»): the site pill with «Foro» current and, for a member, the account menu. */
export function ForumHeader({ account }: { account?: ReactNode }) {
  return (
    <SitePill section="Foro" homeHref="/foro" homeLabel="ASO Computación Foro, inicio" siteLinks={SITE_LINKS}>
      {account}
    </SitePill>
  );
}
