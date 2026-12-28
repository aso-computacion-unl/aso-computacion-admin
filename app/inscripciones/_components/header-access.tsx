"use client";

import { usePathname } from "next/navigation";

import type { OwnForumAccount } from "@/application";
import { Button } from "@/components/ui/button";

import { IdentityChip } from "../../_components/identity-chip";
import { SignOutButton } from "../../_components/member-sign-out-button";

import { registrationListSignInHref } from "./login-problems";

const LIST_PATH = "/inscripciones";
// The member session is the forum's: a UNL account, so the menu names it as the forum does.
const MEMBER_ROLE_LABEL = "Estudiante UNL";
const SESSION_NOTICE = "Tu sesión sigue abierta 30 días en este navegador. En una computadora compartida, ciérrala al terminar.";

interface RegistrationHeaderAccessProps {
  /** The signed-in member's own name and email, or null for a visitor. */
  member: OwnForumAccount | null;
  /** The Google sign-in is configured on this server: only then is it offered. */
  loginAvailable: boolean;
}

/**
 * The account control of the registrations' bar: the member's account menu with the sign-out, which leaves them on the
 * list (S2), or, for a visitor on the list, the optional UNL access (S1): "Entrar", the forum's Google sign-in, which
 * comes back to the list. An event's page offers no visitor a second sign-in: the page itself owns it.
 */
export function RegistrationHeaderAccess({ member, loginAvailable }: RegistrationHeaderAccessProps) {
  const onList = usePathname() === LIST_PATH;

  if (member) {
    return <IdentityChip name={member.name} email={member.email} roleLabel={MEMBER_ROLE_LABEL} notice={SESSION_NOTICE} signOut={<SignOutButton returnTo={LIST_PATH} />} />;
  }

  return onList && loginAvailable ? (
    <Button asChild size="sm" className="ml-1 px-4 md:ml-3 md:px-5">
      {/* A plain link, not next/link: it starts a redirect flow and must not be prefetched. */}
      <a href={registrationListSignInHref()}>
        Entrar<span className="sr-only"> con tu correo @unl.edu.ec</span>
      </a>
    </Button>
  ) : null;
}
