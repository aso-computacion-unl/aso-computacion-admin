import type { Metadata } from "next";
import type { ReactNode } from "react";

import { getForumMember } from "@/interface/forum/require-forum-member";
import { FORUM_APP } from "@/interface/pwa/app-metadata";

import { IdentityChip } from "../_components/identity-chip";
import { InstallApp } from "../_components/install-app";
import { SignOutButton } from "../_components/member-sign-out-button";
import { ServiceWorker } from "../_components/service-worker";

import { ForumHeader, ForumSiteLinks } from "./_components/forum-header";
import "./forum.css";

export const metadata: Metadata = {
  title: { default: "Foro — ASO Computación", template: "%s — Foro ASO" },
  description: "El foro de estudiantes de ASO Computación.",
  robots: { index: false, follow: false },
  ...FORUM_APP,
};

// The header names the signed-in member and every page checks the session: none of it can be prerendered.
export const dynamic = "force-dynamic";

// Sign-in is limited to the university's Google accounts, so the forum labels every member as a student.
const MEMBER_ROLE_LABEL = "Estudiante UNL";

export default async function ForumLayout({ children }: { children: ReactNode }) {
  const member = await getForumMember();

  return (
    <div data-area="forum" className="min-h-screen">
      <a href="#main" className="fixed top-[-4rem] left-3 z-100 rounded bg-action px-4 py-2.5 font-bold text-on-action focus:top-3">
        Saltar al contenido
      </a>

      <ForumHeader
        account={
          member ? (
            <IdentityChip
              name={member.displayName}
              roleLabel={MEMBER_ROLE_LABEL}
              install={
                <>
                  <ForumSiteLinks />
                  <InstallApp className="w-full justify-start" />
                </>
              }
              signOut={<SignOutButton />}
            />
          ) : null
        }
      />

      {/*
        * A reading column by default (threads, events, the new-thread form). A page marks what it needs inside:
        * `data-wide` for the list and a thread and `data-bleed` for the sign-in; both fill the width under the
        * header and set their own spacing.
        */}
      <main
        id="main"
        className="mx-auto w-full max-w-[62rem] pt-8 pr-[max(1rem,env(safe-area-inset-right))] pb-16 pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] has-[[data-bleed]]:max-w-none has-[[data-bleed]]:p-0 has-[[data-wide]]:max-w-none has-[[data-wide]]:p-0"
      >
        {children}
      </main>
      <ServiceWorker />
    </div>
  );
}
