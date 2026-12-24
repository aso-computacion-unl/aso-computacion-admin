import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { initialsOf } from "@/interface/forum/forum-display";
import { cn } from "@/lib/utils";

import { ThemeToggle } from "../../_components/theme-toggle";

import { GuardedForm, GuardedLink } from "./unsaved-changes";

interface ProfileCardProps {
  /** The signed-in person's name, or the emergency label for the password session (it has no account). */
  name: string;
  /** The full role ("Administrador", "Editor"), in the card's accessible name. */
  roleLabel: string;
  /** The role as the narrow card shows it ("Admin"). */
  shortRoleLabel: string;
  emergency: boolean;
  /** Explains the emergency session: the card's title and its accessible description. */
  notice?: string;
  signOut: (formData: FormData) => void | Promise<void>;
}

const NOTICE_ID = "rail-session-notice";

/**
 * Who is signed in, always in sight at the foot of the desktop rail (a phone has the menu of its top bar instead):
 * avatar, name, role and three actions as named icons (Mis sesiones, the theme, Cerrar sesión). In the emergency
 * session the whole card turns tint-red, the role reads «Emergencia» on signal and Cerrar sesión is the danger button;
 * that session has no account, so it has no «Mis sesiones». The card sits on the navy rail in both themes.
 */
export function ProfileCard({ name, roleLabel, shortRoleLabel, emergency, notice, signOut }: ProfileCardProps) {
  const action = cn(
    "size-11 w-full rounded-control text-white/80 hover:bg-white/8 hover:text-white focus-visible:outline-white",
    emergency && "text-on-tint-red hover:bg-on-tint-red/12 hover:text-on-tint-red",
  );

  return (
    <section
      aria-label={emergency ? "Sesión: acceso de emergencia" : `Sesión: ${name}, ${roleLabel}`}
      aria-describedby={notice ? NOTICE_ID : undefined}
      title={notice}
      className={cn(
        "grid w-21 justify-items-center gap-1.5 rounded-2xl px-1 pt-3 pb-1 text-center text-white",
        emergency ? "bg-tint-red text-on-tint-red" : "bg-deep-lift shadow-[inset_0_0_0_1px_rgb(255_255_255/0.15)]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full text-[0.8125rem] font-bold",
          emergency ? "bg-signal text-white" : "bg-deep text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)]",
        )}
      >
        {emergency ? <Icon name="alert" className="size-5" /> : initialsOf(name)}
      </span>
      <div className="grid min-w-0 justify-items-center gap-1.5">
        <b className="max-w-19 text-xs leading-tight font-bold wrap-anywhere">{name}</b>
        <span
          className={cn(
            "rounded-full px-2 py-0.75 text-[0.6875rem] leading-none font-semibold whitespace-nowrap",
            emergency ? "bg-signal text-white" : "text-white/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)]",
          )}
        >
          {shortRoleLabel}
        </span>
      </div>
      {notice ? (
        <p id={NOTICE_ID} className="sr-only">
          {notice}
        </p>
      ) : null}
      <div className={cn("mt-1 grid w-full gap-0.5 border-t pt-1", emergency ? "border-on-tint-red/30" : "border-white/15")}>
        {emergency ? null : (
          <GuardedLink
            href="/admin/sesiones"
            aria-label="Mis sesiones"
            title="Mis sesiones"
            className={cn("grid place-items-center transition-colors duration-150 ease-out", action)}
          >
            <Icon name="monitor" className="size-5" />
          </GuardedLink>
        )}
        <ThemeToggle className={action} />
        <GuardedForm action={signOut} className="contents">
          <Button
            type="submit"
            variant={emergency ? "danger" : "quiet"}
            size="icon"
            title="Cerrar sesión"
            className={emergency ? "w-full rounded-control hover:bg-signal-press" : action}
          >
            <Icon name="out" />
            <span className="sr-only">Cerrar sesión</span>
          </Button>
        </GuardedForm>
      </div>
    </section>
  );
}
