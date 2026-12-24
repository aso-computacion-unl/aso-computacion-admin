import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { Role } from "@/domain/user";
import { cn } from "@/lib/utils";

import { MoreMenu } from "./more-menu";
import { AJUSTES_TABS, CONTENIDO_MORE, CONTENIDO_TABS, visibleTo, type TabItem } from "./nav-items";
import { TabStrip } from "./tab-strip";
import { GuardedLink } from "./unsaved-changes";

type AreaTabsProps =
  | {
      area: "contenido";
      /** The path of the list in view, e.g. `/admin/news`. */
      current: string;
    }
  | {
      area: "ajustes";
      current: string;
      /** Admin-only tabs are hidden from editors; each page still enforces its own role. */
      role: Role;
    };

const TAB = cn(
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-input px-3.5 text-sm font-semibold whitespace-nowrap text-mist",
  "transition-colors duration-150 ease-out hover:bg-foreground/6 hover:text-foreground",
  "aria-[current=page]:border-action aria-[current=page]:bg-action aria-[current=page]:text-on-action",
  // The strip clips what is more than 4px outside a tab: the 2px ring must start closer than the usual 3px.
  "focus-visible:outline-offset-1",
);

/**
 * The tab strip at the top of the pages of an area: Contenido (the types of the landing, with "+ Crear" for the
 * current one, only the «+» on a narrow phone so the tabs keep the room) and Ajustes. The strip scrolls sideways inside
 * its own box on a phone (`TabStrip`), so it never widens the page. Its links ask before they leave unsaved changes behind (`GuardedLink`).
 */
export function AreaTabs(props: AreaTabsProps) {
  const { current } = props;
  const contenido = props.area === "contenido";
  const tabs = contenido ? CONTENIDO_TABS : visibleTo(AJUSTES_TABS, props.role);
  const create = contenido ? [...CONTENIDO_TABS, ...CONTENIDO_MORE].find((tab) => tab.href === current)?.create : undefined;

  return (
    <div data-slot="area-tabs" className="mb-6 flex items-center gap-3">
      <TabStrip current={current}>
        <nav aria-label={contenido ? "Tipo de contenido" : "Ajustes"}>
          <ul className="flex w-max gap-2">
            {tabs.map((tab) => (
              <li key={tab.href}>
                <Tab tab={tab} current={current} />
              </li>
            ))}
            {contenido ? <MoreMenu items={CONTENIDO_MORE} current={current} tabClassName={TAB} /> : null}
          </ul>
        </nav>
      </TabStrip>
      {create ? (
        <Button asChild className="shrink-0 max-[25rem]:w-11 max-[25rem]:px-0">
          <GuardedLink href={create}>
            <Icon name="plus" />
            <span className="max-[25rem]:sr-only">Crear</span>
          </GuardedLink>
        </Button>
      ) : null}
    </div>
  );
}

function Tab({ tab, current }: { tab: TabItem; current: string }) {
  return (
    <GuardedLink href={tab.href} aria-current={tab.href === current ? "page" : undefined} className={TAB}>
      {tab.label}
      {tab.adminOnly ? (
        <>
          <Icon name="lock" className="size-4" />
          <span className="sr-only"> solo administradores</span>
        </>
      ) : null}
    </GuardedLink>
  );
}
