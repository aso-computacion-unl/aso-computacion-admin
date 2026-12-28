"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

import { Icon, type IconName } from "@/components/icons";
import type { Role } from "@/domain/user";
import { cn } from "@/lib/utils";

import { AJUSTES_TABS, AREA_NAV, HOME_NAV, MODULE_NAV, visibleTo } from "./nav-items";
import { GuardedLink } from "./unsaved-changes";
import { useHasUnsavedChanges } from "./use-controlled-form";

export interface PaletteAction {
  id: string;
  label: string;
  href: string;
  group: "Crear" | "Ir a";
  icon: IconName;
  /** The single key that creates it from anywhere in the admin. */
  shortcut?: "E" | "N" | "P";
  /** Other words it answers to. */
  keywords?: string;
}

/** What the board creates, most used first; the first three also have a single-key shortcut. */
export const CREATE_ACTIONS: readonly PaletteAction[] = [
  { id: "new-event", label: "Crear una actividad", href: "/admin/events/new", group: "Crear", icon: "plus", shortcut: "E", keywords: "nuevo evento nueva actividad" },
  { id: "new-news", label: "Publicar una novedad", href: "/admin/news/new", group: "Crear", icon: "plus", shortcut: "N", keywords: "crear nueva noticia novedad" },
  { id: "new-faq", label: "Agregar una pregunta", href: "/admin/faqs/new", group: "Crear", icon: "plus", shortcut: "P", keywords: "crear nueva faq pregunta frecuente" },
  { id: "new-board", label: "Agregar una persona a la directiva", href: "/admin/board/new", group: "Crear", icon: "plus", keywords: "crear integrante miembro" },
  { id: "new-pillar", label: "Agregar una idea a Qué hacemos", href: "/admin/pillars/new", group: "Crear", icon: "plus", keywords: "crear nuevo pilar" },
  { id: "new-sponsor", label: "Agregar un aliado", href: "/admin/sponsors/new", group: "Crear", icon: "plus", keywords: "crear nuevo sponsor patrocinador" },
  { id: "new-social", label: "Agregar una red", href: "/admin/socials/new", group: "Crear", icon: "plus", keywords: "crear red social" },
  { id: "new-command", label: "Agregar un comando", href: "/admin/commands/new", group: "Crear", icon: "plus", keywords: "crear nuevo terminal" },
];

const SHORTCUTS: Readonly<Record<string, string>> = Object.fromEntries(CREATE_ACTIONS.flatMap((action) => (action.shortcut ? [[action.shortcut, action.href]] : [])));

/** Every action the role may take from the palette: create, review the forum, and go to each admin page (from the nav, so nothing drifts). */
export function paletteActions(role: Role): PaletteAction[] {
  const go = (item: { href: string; label: string; icon?: IconName }, keywords?: string): PaletteAction => ({
    id: `go-${item.href}`,
    label: item.label,
    href: item.href,
    group: "Ir a",
    icon: item.icon ?? "right",
    keywords,
  });
  const pages = [
    go(HOME_NAV, "panel"),
    ...visibleTo(MODULE_NAV, role).map((item) => go(item, "contenido pagina sitio evento faq pilares")),
    go({ href: "/admin/registrations", label: "Inscritos", icon: "list" }, "inscripciones"),
    ...AREA_NAV.filter((item) => item.label === "Ajustes").map((item) => go(item)),
    ...visibleTo(AJUSTES_TABS, role).map((item) => go({ ...item, icon: "sliders" }, "ajustes")),
  ];
  const seen = new Set<string>();
  const unique = pages.filter((action) => (seen.has(action.href) ? false : (seen.add(action.href), true)));

  return [...CREATE_ACTIONS, { id: "review-forum", label: "Revisar el foro", href: "/admin/foro/reportes", group: "Ir a", icon: "msg", keywords: "reportes moderar" }, ...unique.filter((action) => action.href !== "/admin/foro/reportes")];
}

/** Lower case without accents, so «noticia» finds «Noticia» and «pagina» finds «Página». */
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** How well one action answers the query, lower is better; null when it does not answer. */
function rank(action: PaletteAction, tokens: readonly string[], whole: string): number | null {
  const label = fold(action.label);
  const words = label.split(/\s+/);
  const haystack = `${label} ${fold(action.group)} ${fold(action.keywords ?? "")}`;

  if (!tokens.every((token) => haystack.includes(token))) return null;
  if (label.startsWith(whole)) return 0;
  if (tokens.every((token) => words.some((word) => word.startsWith(token)))) return 1;
  if (tokens.every((token) => label.includes(token))) return 2;

  return 3;
}

/** The actions that answer the query, best first and in their own order on a tie; all of them for an empty query. */
export function filterActions(actions: readonly PaletteAction[], query: string): PaletteAction[] {
  const whole = fold(query).trim().replace(/\s+/g, " ");

  if (whole === "") return [...actions];

  const tokens = whole.split(" ");

  return actions
    .map((action, index) => ({ action, index, score: rank(action, tokens, whole) }))
    .filter((entry): entry is { action: PaletteAction; index: number; score: number } => entry.score !== null)
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((entry) => entry.action);
}

const TYPING_TARGET = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/** True when a key pressed here is text being written (a field, a select, an editable region), not a command. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (typeof Element === "undefined" || !(target instanceof Element)) return false;

  return target.closest(TYPING_TARGET) !== null || (target instanceof HTMLElement && target.isContentEditable === true);
}

interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat?: boolean;
  isComposing?: boolean;
}

/** Ctrl K, or ⌘ K on a Mac: the palette's own chord, which works even from a field. */
export function isPaletteChord(event: KeyLike): boolean {
  return (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k";
}

/**
 * Where a single-key shortcut (E, N, P) goes, or null when the key must stay a key: while typing, with any
 * modifier held, while a dialog is open, on a held-down repeat, or mid-composition (an accent being typed).
 */
export function shortcutTarget(event: KeyLike, context: { typing: boolean; dialogOpen: boolean }): string | null {
  if (context.typing || context.dialogOpen) return null;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.repeat || event.isComposing) return null;

  return SHORTCUTS[event.key.toUpperCase()] ?? null;
}

/** A modal of the admin is open (the palette itself, the leave question, a preview, a confirm): keys belong to it. */
function dialogIsOpen(): boolean {
  return document.querySelector('[aria-modal="true"], [role="alertdialog"], dialog[open]') !== null;
}

const OPEN_EVENT = "admin:command-palette";

/** Opens the palette from anywhere in the admin (the layout mounts it once and it listens for this). */
export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/** A button that opens the palette, as Ctrl K does: the search of the rail and of the phone's top bar. */
export function PaletteButton({ title, className, children }: { title?: string; className?: string; children: ReactNode }) {
  return (
    <button type="button" title={title} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={openCommandPalette} className={className}>
      {children}
    </button>
  );
}

/**
 * The admin's command palette: Ctrl K / ⌘ K (or `PaletteButton`) opens it, a filter narrows the actions, arrows
 * move, Enter goes and Escape closes, giving the focus back to what opened it. It also owns the single-key
 * shortcuts E, N and P, which go to the create pages when nobody is typing. Renders nothing until opened.
 */
export function CommandPalette({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const unsaved = useHasUnsavedChanges();

  const show = useEffectEvent(() => {
    if (open) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  });

  const onKeyDown = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.defaultPrevented) return;
    if (isPaletteChord(event)) {
      event.preventDefault();
      if (open || !dialogIsOpen()) show();

      return;
    }

    const href = shortcutTarget(event, { typing: isTypingTarget(event.target), dialogOpen: open || dialogIsOpen() });

    // With changes not saved yet, a stray key never takes the page away: the palette's links ask first instead.
    if (href === null || unsaved) return;
    event.preventDefault();
    router.push(href);
  });

  useEffect(() => {
    const keyListener = (event: globalThis.KeyboardEvent) => onKeyDown(event);
    const openListener = () => show();

    document.addEventListener("keydown", keyListener);
    window.addEventListener(OPEN_EVENT, openListener);

    return () => {
      document.removeEventListener("keydown", keyListener);
      window.removeEventListener(OPEN_EVENT, openListener);
    };
  }, []);

  if (!open) return null;

  return (
    <PaletteDialog
      actions={paletteActions(role)}
      opener={opener}
      onClose={(restoreFocus) => {
        setOpen(false);
        if (restoreFocus) opener.current?.focus();
      }}
    />
  );
}

interface PaletteDialogProps {
  actions: readonly PaletteAction[];
  opener: RefObject<HTMLElement | null>;
  /** `restoreFocus` is false when an action was chosen: the page is about to change (or the leave question takes the focus). */
  onClose: (restoreFocus: boolean) => void;
}

function PaletteDialog({ actions, opener, onClose }: PaletteDialogProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const listId = useId();
  const optionId = (index: number) => `${listId}-option-${index}`;
  const shown = filterActions(actions, query);
  const current = Math.min(active, Math.max(0, shown.length - 1));

  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    document.getElementById(optionId(current))?.scrollIntoView({ block: "nearest" });
  });

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose(true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (shown.length > 0) setActive((current + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // The option is a guarded link: clicking it goes, or asks first when a form holds unsaved changes.
      list.current?.querySelector<HTMLAnchorElement>(`#${CSS.escape(optionId(current))}`)?.click();
    } else if (event.key === "Tab") {
      // The filter is the one stop of the dialog: the options are reached with the arrows.
      event.preventDefault();
      input.current?.focus();
    }
  }

  return createPortal(
    <div
      data-area="admin"
      className="fixed inset-0 z-100 grid items-start justify-items-center bg-scrim p-4 pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose(true);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
        className="grid w-full max-w-xl ad-float gap-3 p-4 md:p-6"
      >
        <h2 id={titleId} className="font-display text-2xl leading-tight">
          Buscar o crear
        </h2>
        <label className="flex min-h-13 items-center gap-3 rounded-full bg-field px-5 ring-[1.5px] ring-input ring-inset focus-within:ring-3 focus-within:ring-ring">
          <Icon name="search" className="text-muted-foreground" />
          <span className="sr-only">Buscar o crear</span>
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={shown.length > 0 ? optionId(current) : undefined}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            placeholder="Un nombre o una acción"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded-lg bg-wash px-2 py-0.5 text-[0.8125rem]">Esc</kbd>
        </label>

        <div ref={list} id={listId} role="listbox" aria-label="Acciones" className="grid max-h-[min(24rem,60vh)] grid-cols-[minmax(0,1fr)] gap-0.5 overflow-y-auto">
          {shown.map((action, index) => (
            <GuardedLink
              key={action.id}
              id={optionId(index)}
              href={action.href}
              role="option"
              aria-selected={index === current}
              tabIndex={-1}
              returnFocusTo={opener}
              aria-keyshortcuts={action.shortcut}
              onMouseMove={() => {
                if (index !== current) setActive(index);
              }}
              onClick={() => onClose(false)}
              className={cn(
                "flex min-h-14 items-center gap-3.5 rounded-[1.25rem] px-3 py-2 font-semibold",
                index === current && "bg-wash",
              )}
            >
              <Icon name={action.icon} className="text-link" />
              <span className="min-w-0 flex-1 truncate">{action.label}</span>
              <span className="text-[0.875rem] font-normal text-muted-foreground">{action.group}</span>
              {action.shortcut ? (
                <kbd aria-hidden="true" className="rounded-lg bg-wash px-2 py-0.5 text-[0.8125rem] font-normal pointer-coarse:hidden">
                  {action.shortcut}
                </kbd>
              ) : null}
            </GuardedLink>
          ))}
        </div>
        {shown.length === 0 ? (
          <p role="status" className="px-3 py-4 text-muted-foreground">
            Nada con «{query.trim()}»
          </p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
