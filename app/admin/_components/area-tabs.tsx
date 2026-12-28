import type { ReactNode } from "react";

import type { Role } from "@/domain/user";

import { ACTIVIDADES_TABS, AJUSTES_TABS, FORO_TABS, PAGINA_TABS, visibleTo, type TabItem } from "./nav-items";
import { PageHeader } from "./page-header";
import { TabStrip } from "./tab-strip";
import { GuardedLink } from "./unsaved-changes";

const AREAS = {
  actividades: { title: "Actividades", tabs: ACTIVIDADES_TABS },
  foro: { title: "Foro", tabs: FORO_TABS },
  pagina: { title: "La página", tabs: PAGINA_TABS },
  ajustes: { title: "Ajustes", tabs: AJUSTES_TABS },
} as const satisfies Record<string, { title: string; tabs: readonly TabItem[] }>;

interface AreaHeadProps {
  area: keyof typeof AREAS;
  /** The path of the page in view, e.g. `/admin/faqs`. */
  current: string;
  /** Tabs only an administrator can open are hidden from editors; each page still enforces its own role. */
  role: Role;
  /** The page's primary action. */
  action?: ReactNode;
  /** How much waits behind the area's first tab. */
  waiting?: number;
}

/** The head of a section with several pages: the section's name, what can be done here, and its pages as tabs. */
export function AreaHead({ area, current, role, action, waiting }: AreaHeadProps) {
  const { title, tabs } = AREAS[area];

  return (
    <>
      <PageHeader title={title} action={action} />
      <TabStrip current={current}>
        <nav aria-label={title} data-slot="area-tabs">
          <ul className="ad-pills">
            {visibleTo(tabs, role).map((tab, index) => (
              <li key={tab.href}>
                <GuardedLink href={tab.href} aria-current={tab.href === current ? "page" : undefined}>
                  {tab.label}
                  {index === 0 && waiting !== undefined ? <small className="tabular-nums">{waiting}</small> : null}
                </GuardedLink>
              </li>
            ))}
          </ul>
        </nav>
      </TabStrip>
    </>
  );
}
