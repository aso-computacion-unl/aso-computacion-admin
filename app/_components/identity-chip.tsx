"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";

import { Icon } from "@/components/icons";
import { initialsOf } from "@/interface/forum/forum-display";
import { cn } from "@/lib/utils";

/**
 * The name the top bar shows. A four-part name (two given names, two surnames, the usual form in Ecuador)
 * becomes the first given name and the first surname; a shorter one stays whole, because three parts could
 * be either two given names or two surnames. The full name is in the menu.
 */
export function chipName(name: string): string {
  const parts = name.trim().split(/\s+/);

  return parts.length >= 4 ? `${parts[0]} ${parts[2]}` : parts.join(" ");
}

interface IdentityChipProps {
  /** The signed-in person's name; absent for the emergency session, which has no account. */
  name?: string;
  /** The role pill: "Administrador", "Editor", "Estudiante UNL", or the emergency label. */
  roleLabel: string;
  /** The password session: a signal-red pill and avatar replace the name and the role. */
  emergency?: boolean;
  /** The person's own email, under the name inside the menu (the registrations' header, S2); never in the bar. */
  email?: string;
  /** Explains the session in the menu: the emergency access, or how long a member's session lasts. */
  notice?: string;
  /** The account's own pages (the admin's «Mis sesiones»), as links before the rest. */
  links?: ReactNode;
  /** The way to install the product as an app, only where it is one (the forum); it renders nothing when the browser cannot. */
  install?: ReactNode;
  /** The sign-out control, a form or a button, rendered by the caller because each product signs out its own way. */
  signOut: ReactNode;
  /**
   * The forum's bottom bar: the button looks like a tab and shows this face instead of the avatar and the name, which
   * still name it, and the panel takes this class to open upwards.
   */
  tab?: { className: string; panelClassName: string; face: ReactNode };
}

/** Set on the document root while the menu is open, so the toasts hold their timers instead of expiring under it. */
export const IDENTITY_MENU_OPEN_ATTRIBUTE = "data-identity-menu-open";

const PILL = "rounded-full px-2.5 py-0.5 text-xs leading-5 font-semibold whitespace-nowrap";

/**
 * Who is signed in, header-right in both products: avatar, name and role pill (avatar only on a phone, where the
 * rest is hidden from sight but still names the button).
 * It opens a disclosure with the account's links and the sign-out. The panel is always in the markup, hidden
 * while closed, so it is out of the tab order and the accessibility tree until it opens. Opening moves the
 * focus into it; Escape, a click outside or tabbing away closes it, and Escape returns the focus to the chip.
 */
export function IdentityChip({ name, roleLabel, emergency = false, email, notice, links, install, signOut, tab }: IdentityChipProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    document.documentElement.setAttribute(IDENTITY_MENU_OPEN_ATTRIBUTE, "");
    // The first one that takes the focus: the site links are hidden by CSS where the header already shows them.
    for (const control of panel.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? []) {
      control.focus();
      if (document.activeElement === control) break;
    }

    const isOutside = (target: EventTarget | null) => !root.current?.contains(target as Node | null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    const closeOutside = (event: Event) => {
      if (isOutside(event.target)) setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);

    return () => {
      document.documentElement.removeAttribute(IDENTITY_MENU_OPEN_ATTRIBUTE);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  // Following a link of the menu keeps the layout, and the menu with it, mounted: it closes here. The focus goes to the
  // button first, so it is not lost with the hidden link; a question about unsaved changes takes it from there.
  function closeAfterLink(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target as Element).closest("a[href]")) return;
    trigger.current?.focus();
    setOpen(false);
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className={
          tab?.className ??
          "flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2.5 rounded-full px-1.5 transition-colors duration-150 ease-out hover:bg-foreground/8 aria-expanded:bg-foreground/8 sm:justify-start sm:px-2"
        }
      >
        <span className="sr-only">Menú de cuenta: </span>
        {tab ? null : <Avatar name={name} emergency={emergency} />}
        {tab ? (
          <>
            <span className="sr-only">
              {chipName(name ?? "")} {roleLabel}
            </span>
            {tab.face}
          </>
        ) : emergency ? (
          <span className={cn(PILL, "bg-destructive text-destructive-foreground max-sm:sr-only")}>{roleLabel}</span>
        ) : (
          <>
            <span title={name} className="max-w-48 truncate text-sm font-semibold max-sm:sr-only">
              {chipName(name ?? "")}
            </span>{" "}
            <span className={cn(PILL, "bg-wash text-ink max-sm:sr-only")}>{roleLabel}</span>
          </>
        )}
        {tab ? null : <Icon name="chev" className={cn("hidden size-4 text-muted-foreground transition-transform duration-150 ease-out sm:block", open && "rotate-180")} />}
      </button>
      <div
        ref={panel}
        id={panelId}
        hidden={!open}
        className={cn("absolute top-full right-0 z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-card bg-background p-2 shadow-[0_1.5rem_4.375rem_color-mix(in_srgb,var(--color-ink)_28%,transparent)]", tab?.panelClassName)}
      >
        <div className="grid gap-1.5 px-3 pt-2 pb-3">
          {emergency ? (
            <>
              <span className={cn(PILL, "w-fit bg-destructive text-destructive-foreground")}>{roleLabel}</span>
              {notice ? <p className="text-sm leading-snug text-muted-foreground">{notice}</p> : null}
            </>
          ) : (
            <div className="grid gap-1">
              <span className="text-sm font-semibold wrap-anywhere">{name}</span>
              {email ? <span className="text-sm text-muted-foreground wrap-anywhere">{email}</span> : null}
              <span className={cn(PILL, "w-fit bg-wash text-ink")}>{roleLabel}</span>
              {notice ? <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{notice}</p> : null}
            </div>
          )}
        </div>
        <div onClick={closeAfterLink} className="grid gap-0.5 border-t border-border pt-2">
          {links}
          {install}
          {signOut}
        </div>
      </div>
    </div>
  );
}

function Avatar({ name, emergency }: { name?: string; emergency: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold",
        emergency ? "bg-destructive text-destructive-foreground" : "bg-wash text-ink",
      )}
    >
      {emergency ? <Icon name="alert" className="size-4" /> : initialsOf(name ?? "")}
    </span>
  );
}
