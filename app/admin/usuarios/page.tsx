import { createAdminInvite } from "@/interface/admin/users/actions";
import { getAdminUsers, getPendingInvites } from "@/interface/admin/users/users-admin-read";
import { ROLE_LABELS } from "@/interface/admin/role-labels";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { initialsOf } from "@/interface/forum/forum-display";

import { AreaHead } from "../_components/area-tabs";
import { SectionTitle } from "../_components/section-title";
import { CreateInviteForm } from "./_components/create-invite-form";
import { RevokeInviteButton } from "./_components/revoke-invite-button";
import { UserActiveControl, UserRoleSelect } from "./_components/user-row-controls";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

const EXPIRY = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeZone: "America/Guayaquil" });
const LAST_LOGIN = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" });

export default async function AdminUsersPage() {
  const actor = await requirePageSession("ADMIN");
  const [users, invites] = await Promise.all([getAdminUsers(), getPendingInvites()]);
  const nobodyElse = users.every((user) => user.id === actor.userId);

  return (
    <div className="ad-page">
      <AreaHead area="ajustes" current="/admin/usuarios" role="ADMIN" />

      {/* Inviting, the one action of the screen, stands beside the people (after them on a phone). */}
      <div className="ad-beside">
        <div className="ad-stack">
          <section aria-labelledby="users-title" className="ad-sheet grid gap-3">
            <SectionTitle id="users-title">Quién entra al panel</SectionTitle>
            <ul className="ad-rows" aria-label="Equipo">
              {users.map((user) => (
                <li key={user.id} className="ad-row">
                  <span aria-hidden="true" className="ad-avatar mr-0! size-11!">
                    {initialsOf(user.name)}
                  </span>
                  <div className="ad-name">
                    <h3>
                      {user.name}
                      {user.id === actor.userId ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                    </h3>
                    <p>{user.email}</p>
                    <p>{user.active ? (user.lastLoginAt ? `Entró el ${LAST_LOGIN.format(user.lastLoginAt)}` : "Todavía no ha entrado") : "Sin acceso"}</p>
                  </div>
                  <UserRoleSelect id={user.id} name={user.name} role={user.role} />
                  <div className="ad-tools">
                    <UserActiveControl id={user.id} name={user.name} active={user.active} />
                  </div>
                </li>
              ))}
            </ul>
            {nobodyElse ? <p className="text-muted-foreground">{users.length === 0 ? "Todavía nadie entra con Google." : "Por ahora solo entras tú."}</p> : null}
          </section>
        </div>

        <aside className="ad-stack">
          <section aria-labelledby="invite-title" className="ad-sheet @container grid gap-4">
            <SectionTitle id="invite-title">Invitar a una persona</SectionTitle>
            <CreateInviteForm action={createAdminInvite} />
          </section>
          {invites.length > 0 ? (
            <section aria-labelledby="pending-title" className="ad-sheet grid gap-3">
              <SectionTitle id="pending-title">Invitaciones pendientes</SectionTitle>
              <ul className="grid gap-4" aria-label="Invitaciones pendientes">
                {invites.map((invite) => (
                  <li key={invite.id} className="grid justify-items-start gap-1">
                    <p className="font-semibold wrap-anywhere">{invite.email}</p>
                    <p className="text-[0.9375rem] text-muted-foreground">
                      {ROLE_LABELS[invite.role]}. Vence el {EXPIRY.format(invite.expiresAt)}
                    </p>
                    <RevokeInviteButton id={invite.id} email={invite.email} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
