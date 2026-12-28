"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/components/icons";
import type { Role } from "@/domain/user";

import { BrandIsotype } from "../../_components/brand-mark";
import { PaletteButton } from "./command-palette";
import { activeArea, AJUSTES_TABS, areaNav, HOME_NAV, PAGINA_TABS, TAB_BAR_AREAS, visibleTo, type NavItem } from "./nav-items";
import { GuardedLink } from "./unsaved-changes";

interface NavProps {
  role: Role;
  /** Open forum reports; 0 also when the queue could not be read. */
  openReports: number;
}

/** Inicio first, then the five sections, each with whether it is the page's own. */
function useNavItems(role: Role): { item: NavItem; current: boolean }[] {
  const pathname = usePathname();
  const area = activeArea(pathname);

  return [{ item: HOME_NAV, current: pathname === HOME_NAV.href }, ...areaNav(role).map((item) => ({ item, current: item === area }))];
}

function Badge({ item, openReports }: { item: NavItem; openReports: number }) {
  if (item.label !== "Foro" || openReports === 0) return null;

  return (
    <span className="ad-badge">
      {openReports}
      <span className="sr-only"> por revisar</span>
    </span>
  );
}

function BrandLink({ children }: { children?: ReactNode }) {
  return (
    <GuardedLink href="/admin" aria-label="ASO Computación, inicio de la administración" className="ad-brand">
      <span className="ad-tile">
        <BrandIsotype width={26} height={30} />
      </span>
      {children}
    </GuardedLink>
  );
}

/**
 * The desktop rail: the brand, the search and the six sections, always in sight. The section of the page is lit by the
 * `matches` of each item (nav-items.ts). Every link asks before it leaves unsaved changes behind, and so does the tab bar.
 */
export function Rail({ role, openReports }: NavProps) {
  const items = useNavItems(role);

  return (
    <>
      <BrandLink>
        <b>ASO Computación</b>
      </BrandLink>
      <PaletteButton title="Buscar o crear (Ctrl K)" className="ad-find">
        <Icon name="search" />
        <span>Buscar o crear</span>
        <kbd aria-hidden="true">Ctrl K</kbd>
      </PaletteButton>
      <nav aria-label="Áreas" className="ad-nav">
        <ul>
          {items.map(({ item, current }) => (
            <li key={item.href}>
              <GuardedLink href={item.href} aria-current={current ? "page" : undefined}>
                <Icon name={item.icon} className="size-5.5" />
                <span>{item.label}</span>
                <Badge item={item} openReports={openReports} />
              </GuardedLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

/**
 * The phone's bottom bar: Inicio and the three sections used most, one tap away, and «Más» with the other two. On a
 * phone held sideways it is one 48px row. The room it takes is `--tab-bar-space` (globals.css): change both together.
 */
export function TabBar({ role, openReports }: NavProps) {
  const items = useNavItems(role);
  const rest = items.slice(TAB_BAR_AREAS + 1);

  return (
    <nav aria-label="Áreas" data-slot="tab-bar" className="ad-tabs fixed lg:hidden">
      <ul>
        {items.slice(0, TAB_BAR_AREAS + 1).map(({ item, current }) => (
          <li key={item.href}>
            <GuardedLink href={item.href} aria-current={current ? "page" : undefined}>
              <Icon name={item.icon} className="size-5.5" />
              {item.label}
              <Badge item={item} openReports={openReports} />
            </GuardedLink>
          </li>
        ))}
        <More items={rest} role={role} />
      </ul>
    </nav>
  );
}

/** «Más»: a sheet over the bar with the sections that do not fit it. Escape, a tap outside or leaving it closes it. */
function More({ items, role }: { items: { item: NavItem; current: boolean }[]; role: Role }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLLIElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const inside: Record<string, string> = {
    "La página": visibleTo(PAGINA_TABS, role).map((tab) => tab.label).join(", "),
    Ajustes: visibleTo(AJUSTES_TABS, role).map((tab) => tab.label).join(", "),
  };

  useEffect(() => {
    if (!open) return;

    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener("pointerdown", close);

    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <li
      ref={root}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;

        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="more-menu"
        data-current={items.some(({ current }) => current) ? "" : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="menu" className="size-5.5" />
        Más
      </button>
      <ul id="more-menu" data-slot="more-menu" hidden={!open} className="ad-float ad-more">
        {items.map(({ item, current }) => (
          <li key={item.href}>
            <GuardedLink href={item.href} aria-current={current ? "page" : undefined} returnFocusTo={button} onClick={() => setOpen(false)}>
              <Icon name={item.icon} className="size-5.5 text-link" />
              <span>
                <b>{item.label}</b>
                <small>{inside[item.label]}</small>
              </span>
            </GuardedLink>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** The phone's top bar: the way to Inicio, the name of the section, the search and the account. */
export function PhoneTopBar({ account }: { account: ReactNode }) {
  const pathname = usePathname();
  const title = pathname === HOME_NAV.href ? HOME_NAV.label : (activeArea(pathname)?.label ?? "Admin ASO");

  return (
    <header className="ad-top lg:hidden">
      <BrandLink />
      <span className="min-w-0 flex-1 truncate font-semibold">{title}</span>
      <PaletteButton className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-wash">
        <Icon name="search" className="size-6" />
        <span className="sr-only">Buscar o crear</span>
      </PaletteButton>
      {account}
    </header>
  );
}
