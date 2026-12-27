import type { Metadata } from "next";
import type { ReactNode } from "react";

import { reportError } from "@/infrastructure/observability/report-error";
import { getForumCategories } from "@/interface/forum/forum-read";
import { getForumMember } from "@/interface/forum/require-forum-member";
import { FORUM_APP } from "@/interface/pwa/app-metadata";

import { IdentityChip } from "../_components/identity-chip";
import { InstallApp } from "../_components/install-app";
import { SignOutButton } from "../_components/member-sign-out-button";
import { ServiceWorker } from "../_components/service-worker";

import { ForumHeader, ForumSiteLinks } from "./_components/forum-header";
import { FORUM_TAB, ForumTabFace } from "./_components/forum-tab";
import { ForumTabBar } from "./_components/forum-tab-bar";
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

/** The categories «Preguntar» offers. Nothing catches an error of this layout (error.tsx is inside it), so a failed read only leaves the button out. */
async function tabBarCategories() {
  try {
    return (await getForumCategories()).map(({ slug, name }) => ({ slug, name }));
  } catch (error) {
    console.error("The categories of the forum's bottom bar could not be read.");
    reportError(error, { action: "forum-tab-bar" });

    return [];
  }
}

export default async function ForumLayout({ children }: { children: ReactNode }) {
  const member = await getForumMember();
  const account = member
    ? {
        name: member.displayName,
        roleLabel: MEMBER_ROLE_LABEL,
        install: (
          <>
            <ForumSiteLinks />
            <InstallApp className="w-full justify-start" />
          </>
        ),
        signOut: <SignOutButton />,
      }
    : null;

  return (
    <div data-area="forum" className="min-h-screen">
      <a href="#main" className="fixed top-[-4rem] left-3 z-100 rounded bg-action px-4 py-2.5 font-bold text-on-action focus:top-3">
        Saltar al contenido
      </a>

      <ForumHeader
        account={
          account ? (
            <div className="forum-wide-only">
              <IdentityChip {...account} />
            </div>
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
      {account ? (
        <ForumTabBar
          categories={await tabBarCategories()}
          account={
            <IdentityChip
              {...account}
              tab={{
                className: FORUM_TAB,
                panelClassName: "forum-tab-panel text-foreground",
                face: (
                  <ForumTabFace icon="user">
                    <span aria-hidden="true">Cuenta</span>
                  </ForumTabFace>
                ),
              }}
            />
          }
        />
      ) : null}
      <ServiceWorker />
    </div>
  );
}
