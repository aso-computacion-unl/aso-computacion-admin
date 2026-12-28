import { Icon } from "@/components/icons";
import { initialsOf } from "@/interface/forum/forum-display";

import { InstallApp } from "../../_components/install-app";
import { GuardedForm, GuardedLink } from "./unsaved-changes";

interface ProfileCardProps {
  /** The signed-in person's name, or the emergency label for the password session (it has no account). */
  name: string;
  roleLabel: string;
  emergency: boolean;
  /** Explains the emergency session: the card's title and its accessible description. */
  notice?: string;
  signOut: (formData: FormData) => void | Promise<void>;
}

const NOTICE_ID = "rail-session-notice";

/**
 * Who is signed in, at the foot of the desktop rail (a phone has the menu of its top bar): name and role, which lead to
 * their sessions, and the way out. The emergency session turns the card red and has no «Mis sesiones», because it has no account.
 */
export function ProfileCard({ name, roleLabel, emergency, notice, signOut }: ProfileCardProps) {
  return (
    <section
      aria-label={emergency ? "Sesión: acceso de emergencia" : `Sesión: ${name}, ${roleLabel}`}
      aria-describedby={notice ? NOTICE_ID : undefined}
      title={notice}
      data-emergency={emergency ? "" : undefined}
      className="ad-me"
    >
      <InstallApp className="w-full justify-start text-inherit hover:text-inherit" />
      <div>
        {emergency ? (
          <span className="ad-me-who">
            <span aria-hidden="true" className="ad-avatar">
              <Icon name="alert" className="size-4.5" />
            </span>
            <b className="min-w-0 leading-tight">{name}</b>
          </span>
        ) : (
          <GuardedLink href="/admin/sesiones" title="Mis sesiones" className="ad-me-who">
            <span aria-hidden="true" className="ad-avatar">
              {initialsOf(name)}
            </span>
            <span className="min-w-0 leading-tight">
              <b className="block truncate">{name}</b>
              <small className="block truncate">{roleLabel}</small>
            </span>
            <span className="sr-only">Mis sesiones</span>
          </GuardedLink>
        )}
        <GuardedForm action={signOut} className="contents">
          <button type="submit" title="Cerrar sesión" className="ad-me-action">
            <Icon name="out" />
            <span className="sr-only">Cerrar sesión</span>
          </button>
        </GuardedForm>
      </div>
      {notice ? (
        <p id={NOTICE_ID} className="sr-only">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
