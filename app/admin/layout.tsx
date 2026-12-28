import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getAdminForumReports } from "@/interface/admin/forum/forum-moderation-read";
import { BREAK_GLASS_NOTICE, EMERGENCY_LABEL, ROLE_LABELS } from "@/interface/admin/role-labels";
import { logout } from "@/interface/auth/actions";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { LANDING_URL } from "@/interface/public/landing-site";
import { ADMIN_APP } from "@/interface/pwa/app-metadata";

import { IdentityChip } from "../_components/identity-chip";
import { InstallApp } from "../_components/install-app";
import { ServiceWorker } from "../_components/service-worker";

import { PhoneTopBar, Rail, TabBar } from "./_components/admin-nav";
import { CommandPalette } from "./_components/command-palette";
import { ProfileCard } from "./_components/profile-card";
import { ToastProvider } from "./_components/toast";
import { GuardedForm, GuardedLink, UnsavedChangesProvider } from "./_components/unsaved-changes";
import "./admin.css";

export const metadata: Metadata = ADMIN_APP;

// Every admin page checks the session in the database, so none of them can be prerendered.
export const dynamic = "force-dynamic";

// Server actions run in the page's function. After a mutation `after()` holds it open while the
// landing rebuild debounces (deploy-hook.ts), so the default 10 s would cut it short.
export const maxDuration = 30;

/** The number beside «Foro». A queue that cannot be read shows no number instead of taking the whole panel down. */
async function openReportCount(): Promise<number> {
  try {
    return (await getAdminForumReports({ status: "open", page: 1 })).total;
  } catch {
    return 0;
  }
}

interface AdminLayoutProps {
  children: ReactNode;
}

/**
 * The admin shell (DESIGN.md): the rail with the six sections and who is signed in on a wide screen; on a phone a top
 * bar with the section's name, the search and the account, and the bottom bar.
 */
export default async function AdminLayout({ children }: AdminLayoutProps) {
  const actor = await requirePageSession();
  const openReports = await openReportCount();

  const emergency = actor.kind === "break_glass";
  const profile = {
    name: emergency ? EMERGENCY_LABEL : actor.name,
    roleLabel: emergency ? "Emergencia" : ROLE_LABELS[actor.role],
    emergency,
    notice: emergency ? BREAK_GLASS_NOTICE : undefined,
    signOut: logout,
  };

  // The phone's account menu: what the rail's card offers, asking before it leaves unsaved changes in the same way.
  const account = (
    <IdentityChip
      name={emergency ? undefined : profile.name}
      roleLabel={profile.roleLabel}
      emergency={emergency}
      notice={profile.notice}
      links={
        // The emergency session has no account, so it has no sessions of its own.
        emergency ? null : (
          <Button asChild variant="quiet" className="w-full justify-start">
            <GuardedLink href="/admin/sesiones">
              <Icon name="monitor" />
              Mis sesiones
            </GuardedLink>
          </Button>
        )
      }
      install={<InstallApp className="w-full justify-start" />}
      signOut={
        <GuardedForm action={logout}>
          <Button type="submit" variant={emergency ? "danger" : "quiet"} className="w-full justify-start">
            <Icon name="out" />
            Cerrar sesión
          </Button>
        </GuardedForm>
      }
    />
  );

  // One "leave without saving?" dialog for the whole admin: the rail, the tab bars, the profile card, the account menu and the links of every page ask through it.
  return (
    <UnsavedChangesProvider>
      <div data-area="admin" className="ad-app">
        <a href="#main" className="fixed top-[-4rem] left-3 z-100 rounded-full bg-ink px-5 py-3 font-semibold text-paper focus:top-3">
          Saltar al contenido
        </a>

        <aside className="ad-rail">
          <Rail role={actor.role} openReports={openReports} />
          <a href={`${LANDING_URL}/`} className="ad-rail-link">
            <Icon name="site" />
            Ver la página
          </a>
          <ProfileCard {...profile} />
        </aside>

        <div className="min-w-0">
          <PhoneTopBar account={account} />

          <main id="main" className="ad-main">
            <ToastProvider>{children}</ToastProvider>
          </main>
        </div>

        <TabBar role={actor.role} openReports={openReports} />
        {/* Ctrl K and the E/N/P shortcuts work on every admin page; inside the provider, so its links still ask before leaving unsaved changes. */}
        <CommandPalette role={actor.role} />
        <ServiceWorker />
      </div>
    </UnsavedChangesProvider>
  );
}
