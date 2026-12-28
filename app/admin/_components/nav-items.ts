import type { IconName } from "@/components/icons";
import type { Role } from "@/domain/user";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Where the module creates its content, for the interface audit (scripts/ui-audit/targets.ts). */
  action?: { href: string; label: string };
  /** Hidden from editors (the page and its actions enforce it too; hiding is only courtesy). */
  adminOnly?: true;
}

/** The content modules, in the order the board uses them most: what the palette goes to. */
export const MODULE_NAV: readonly NavItem[] = [
  { href: "/admin/events", label: "Actividades", icon: "calendar", action: { href: "/admin/events/new", label: "Crear una actividad" } },
  { href: "/admin/news", label: "Novedades", icon: "news", action: { href: "/admin/news/new", label: "Publicar una novedad" } },
  { href: "/admin/faqs", label: "Preguntas", icon: "faq", action: { href: "/admin/faqs/new", label: "Agregar una pregunta" } },
  { href: "/admin/board", label: "Directiva", icon: "users", action: { href: "/admin/board/new", label: "Agregar una persona" } },
  { href: "/admin/pillars", label: "Qué hacemos", icon: "pillars", action: { href: "/admin/pillars/new", label: "Agregar una idea" } },
  { href: "/admin/sponsors", label: "Aliados", icon: "star", action: { href: "/admin/sponsors/new", label: "Agregar un aliado" } },
  { href: "/admin/socials", label: "Redes", icon: "share", action: { href: "/admin/socials/new", label: "Agregar una red" } },
  { href: "/admin/commands", label: "Comandos", icon: "terminal", action: { href: "/admin/commands/new", label: "Agregar un comando" } },
  { href: "/admin/settings", label: "Textos", icon: "edit", adminOnly: true, action: { href: "/admin/settings", label: "Editar textos" } },
];

export const HOME_NAV: NavItem = { href: "/admin", label: "Inicio", icon: "home" };

export function visibleTo<T extends { adminOnly?: true }>(items: readonly T[], role: Role): T[] {
  return items.filter((item) => !item.adminOnly || role === "ADMIN");
}

/** One tab of an area: a page of it, labelled as the tab reads. */
export interface TabItem {
  href: string;
  label: string;
  /** Hidden from editors (the page enforces it too). */
  adminOnly?: true;
}

export interface AreaNavItem extends NavItem {
  /**
   * The pages that keep this area lit. A path matches itself and everything under it (whole segments only);
   * `*` stands for one segment. When two areas match, the longest pattern wins.
   */
  matches: readonly string[];
}

/** An activity and the people who signed up for it are one job. */
export const ACTIVIDADES_TABS: readonly TabItem[] = [
  { href: "/admin/events", label: "Actividades" },
  { href: "/admin/registrations", label: "Inscritos" },
];

/** What students reported, what was decided, who takes part and where they write. */
export const FORO_TABS: readonly TabItem[] = [
  { href: "/admin/foro/reportes", label: "Por revisar" },
  { href: "/admin/foro/reportes?estado=cerrados", label: "Revisados" },
  { href: "/admin/foro/miembros", label: "Miembros" },
  { href: "/admin/foro/categorias", label: "Categorías", adminOnly: true },
];

/** What else the public page shows, most used first. */
export const PAGINA_TABS: readonly TabItem[] = [
  { href: "/admin/faqs", label: "Preguntas" },
  { href: "/admin/board", label: "Directiva" },
  { href: "/admin/pillars", label: "Qué hacemos" },
  { href: "/admin/sponsors", label: "Aliados" },
  { href: "/admin/socials", label: "Redes" },
  { href: "/admin/commands", label: "Comandos" },
  { href: "/admin/settings", label: "Textos", adminOnly: true },
];

/** The Ajustes tabs in order; the entry route lands on the first one the role can open. */
export const AJUSTES_TABS: readonly TabItem[] = [
  { href: "/admin/usuarios", label: "Equipo", adminOnly: true },
  { href: "/admin/sesiones", label: "Mis sesiones" },
  { href: "/admin/registro", label: "Historial", adminOnly: true },
  { href: "/admin/papelera", label: "Papelera" },
];

const paths = (tabs: readonly TabItem[]) => tabs.map((tab) => tab.href);

/** The five sections after Inicio (`HOME_NAV`). All are open to editors; each page still enforces its own role. */
export const AREA_NAV: readonly AreaNavItem[] = [
  { href: "/admin/events", label: "Actividades", icon: "calendar", matches: paths(ACTIVIDADES_TABS) },
  { href: "/admin/news", label: "Novedades", icon: "news", matches: ["/admin/news"] },
  { href: "/admin/foro/reportes", label: "Foro", icon: "msg", matches: ["/admin/foro"] },
  { href: "/admin/faqs", label: "La página", icon: "eye", matches: paths(PAGINA_TABS) },
  { href: "/admin/ajustes", label: "Ajustes", icon: "sliders", matches: ["/admin/ajustes", ...paths(AJUSTES_TABS)] },
];

/** The phone's bar has room for Inicio and three sections; the rest are behind «Más». */
export const TAB_BAR_AREAS = 3;

export function areaNav(role: Role): AreaNavItem[] {
  return AREA_NAV.filter((item) => !item.adminOnly || role === "ADMIN");
}

/** The pattern's length when the path matches it, 0 when it does not. */
function matchLength(pathname: string, pattern: string): number {
  const source = pattern.split("*").join("[^/]+");

  return new RegExp(`^${source}(?:/|$)`).test(pathname) ? pattern.length : 0;
}

/** The area a page belongs to; undefined for the home and for pages outside every area. */
export function activeArea(pathname: string): AreaNavItem | undefined {
  let best: { item: AreaNavItem; length: number } | undefined;

  for (const item of AREA_NAV) {
    for (const pattern of item.matches) {
      const length = matchLength(pathname, pattern);

      if (length > (best?.length ?? 0)) best = { item, length };
    }
  }

  return best?.item;
}

/** Where /admin/ajustes sends the role: its first visible tab, so an editor never lands on a page that bounces them home. */
export function ajustesTarget(role: Role): string {
  return visibleTo(AJUSTES_TABS, role)[0]?.href ?? "/admin/sesiones";
}
