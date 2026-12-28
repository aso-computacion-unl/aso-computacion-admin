import Link from "next/link";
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

/** The Google sign-in, which asks which account. A plain link, not next/link: it starts a redirect flow and must not be prefetched. */
const SWITCH_ACCOUNT_HREF = "/foro/auth/google/start";

/** The member's rows of the account menu. The site's sections come first where the bar has no room for them (below lg). */
export function ForumAccountLinks() {
  return (
    <>
      {SITE_LINKS.map(({ href, label, icon }) => (
        <Button key={label} asChild variant="quiet" className="w-full justify-start lg:hidden">
          <a href={href}>
            <Icon name={icon} />
            {label}
          </a>
        </Button>
      ))}
      <Button asChild variant="quiet" className="w-full justify-start">
        <Link href="/inscripciones">
          <Icon name="events" />
          Mis entradas
        </Link>
      </Button>
      <Button asChild variant="quiet" className="w-full justify-start">
        <a href={SWITCH_ACCOUNT_HREF}>
          <Icon name="users" />
          Cambiar de cuenta
        </a>
      </Button>
    </>
  );
}

/** The forum's header on every forum page: the site bar with «Foro» current and, for a member, the account menu. */
export function ForumHeader({ account }: { account?: ReactNode }) {
  return (
    <SitePill section="Foro" homeHref="/foro" homeLabel="ASO Computación Foro, inicio" siteLinks={SITE_LINKS}>
      {account}
    </SitePill>
  );
}
