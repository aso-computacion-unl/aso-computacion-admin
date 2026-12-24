import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { BREAK_GLASS_NOTICE, EMERGENCY_LABEL, ROLE_LABELS } from "@/interface/admin/role-labels";
import { logout } from "@/interface/auth/actions";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { ADMIN_APP } from "@/interface/pwa/app-metadata";

import { IdentityChip } from "../_components/identity-chip";
import { ServiceWorker } from "../_components/service-worker";
import { AdminThemeDefault } from "../_components/theme-toggle";

import { PhoneTopBar, Rail, TabBar } from "./_components/admin-nav";
import { CommandPalette, PaletteButton } from "./_components/command-palette";
import { ProfileCard } from "./_components/profile-card";
import { ToastProvider } from "./_components/toast";
import { GuardedForm, GuardedLink, UnsavedChangesProvider } from "./_components/unsaved-changes";
import "./timeline.css";

export const metadata: Metadata = ADMIN_APP;

// Every admin page checks the session in the database, so none of them can be prerendered.
export const dynamic = "force-dynamic";

// Server actions run in the page's function. After a mutation `after()` holds it open while the
// landing rebuild debounces (deploy-hook.ts), so the default 10 s would cut it short.
export const maxDuration = 30;

/** The rail's 84px card has room for a short role only. */
const SHORT_ROLE_LABELS = { ADMIN: "Admin", EDITOR: "Editor" } as const;

interface AdminLayoutProps {
  children: ReactNode;
}

/**
 * The admin shell (design/system.md «Admin page layout»): the floating rail with the profile card at its foot on
 * desktop; on a phone a top bar with the area's name and the account menu, and the floating bottom bar. `main` has no
 * max-width: it runs to the window's edge with the side padding of the breakpoint.
 */
export default async function AdminLayout({ children }: AdminLayoutProps) {
  const actor = await requirePageSession();

  const emergency = actor.kind === "break_glass";
  const profile = {
    name: emergency ? EMERGENCY_LABEL : actor.name,
    roleLabel: emergency ? "Emergencia" : ROLE_LABELS[actor.role],
    shortRoleLabel: emergency ? "Emergencia" : SHORT_ROLE_LABELS[actor.role],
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
      {/* `data-area` turns on the admin's rounded, filled controls in the shared components (`in-data-[area=admin]:`). */}
      {/* The side insets keep the page clear of the notch of a phone held sideways, in the installed app. */}
      <div data-area="admin" className="min-h-screen pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] lg:grid lg:grid-cols-[7rem_minmax(0,1fr)]">
        <AdminThemeDefault />
        <a
          href="#main"
          className="fixed top-[-4rem] left-3 z-100 rounded-full bg-action px-4 py-2.5 font-bold text-on-action focus:top-3"
        >
          Saltar al contenido
        </a>

        <aside className="sticky top-0 z-30 hidden h-dvh py-3 pl-3 lg:block">
          <div className="flex h-full w-22 flex-col items-center gap-4 overflow-y-auto rounded-card bg-deep pt-4 pb-3 text-white">
            <Rail role={actor.role} />
            {/*
              * Named apart from the lists' own «Buscar»; the tooltip says what it does and its key. A pill of the rail,
              * close under the areas: a taller one pushes the card of a long name off a 768px-tall screen.
              */}
            <PaletteButton
              title="Buscar o crear (Ctrl K)"
              className="relative -mt-2.5 grid h-8 w-14 shrink-0 place-items-center rounded-full text-white/80 transition-colors duration-150 ease-out hover:bg-white/8 hover:text-white focus-visible:outline-offset-0 focus-visible:outline-white pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1"
            >
              <Icon name="search" className="size-5" />
              <span className="sr-only">Paleta de comandos</span>
            </PaletteButton>
            <div className="mt-auto">
              <ProfileCard {...profile} />
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <PhoneTopBar account={account} />

          <main
            id="main"
            className="w-full px-4 pt-5 pb-[calc(var(--tab-bar-space)+1.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pt-8 lg:pb-12 min-[90rem]:px-10 min-[120rem]:px-12"
          >
            <ToastProvider>{children}</ToastProvider>
          </main>
        </div>

        <TabBar role={actor.role} />
        {/* Ctrl K and the E/N/P shortcuts work on every admin page; inside the provider, so its links still ask before leaving unsaved changes. */}
        <CommandPalette role={actor.role} />
        <ServiceWorker />
      </div>
    </UnsavedChangesProvider>
  );
}
