import { Icon } from "@/components/icons";
import { formatStamp } from "@/interface/admin/day-groups";
import { getActiveSessions } from "@/interface/admin/sessions/sessions-admin-read";
import { groupSessionsByPerson } from "@/interface/admin/sessions/group-sessions";
import { describeUserAgent } from "@/interface/admin/sessions/user-agent";

import { AreaHead } from "../_components/area-tabs";
import { EmptyState } from "../_components/empty-state";
import { SectionTitle } from "../_components/section-title";
import { RevokeOthersButton } from "./_components/revoke-others-button";
import { RevokeSessionButton } from "./_components/revoke-session-button";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

export default async function AdminSessionsPage() {
  const { actor, sessions } = await getActiveSessions();
  const isAdmin = actor.role === "ADMIN";
  const now = new Date();

  return (
    <div className="ad-page">
      <AreaHead area="ajustes" current="/admin/sesiones" role={actor.role} />
      {sessions.length === 0 ? (
        <section className="ad-sheet">
          <EmptyState icon="lock">No hay sesiones abiertas.</EmptyState>
        </section>
      ) : (
        groupSessionsByPerson(sessions).map((group) => {
          const owner = group.userId === null ? "Acceso de emergencia" : (group.userName ?? "Cuenta sin nombre");
          const headingId = `sessions-${group.userId ?? "break-glass"}`;

          return (
            <section key={group.userId ?? "break-glass"} aria-labelledby={headingId} className="ad-sheet grid gap-3">
              <div className="ad-title">
                <div className="min-w-0">
                  <SectionTitle id={headingId} className="wrap-anywhere">
                    {isAdmin ? owner : "Dónde tienes la sesión abierta"}
                  </SectionTitle>
                  {isAdmin && group.userEmail ? <p className="wrap-anywhere text-muted-foreground">{group.userEmail}</p> : null}
                </div>
                {group.userId !== null && group.closableOthers > 0 ? (
                  <RevokeOthersButton userId={group.userId} label={group.userName ?? "esta cuenta"} count={group.closableOthers} isOwn={group.isOwn} />
                ) : null}
              </div>
              <ul className="ad-rows" aria-labelledby={headingId}>
                {group.sessions.map((session) => {
                  const device = describeUserAgent(session.userAgent);

                  return (
                    <li key={session.id} className="ad-row">
                      <span aria-hidden="true" className="ad-thumb">
                        <Icon name="monitor" />
                      </span>
                      <div className="ad-name">
                        <h3>{device}</h3>
                        <p>
                          Última vez: {formatStamp(session.lastSeenAt, now)}. Entró: {formatStamp(session.createdAt, now)}. Vence: {formatStamp(session.expiresAt, now)}
                        </p>
                      </div>
                      {session.kind === "break_glass" ? (
                        <span className="ad-chip" data-tone="danger">
                          emergencia
                        </span>
                      ) : null}
                      {session.isCurrent ? (
                        <span className="ad-chip" data-tone="ok">
                          esta sesión
                        </span>
                      ) : null}
                      <div className="ad-tools">
                        <RevokeSessionButton sessionId={session.id} label={device} isCurrent={session.isCurrent} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
