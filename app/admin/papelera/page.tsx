import Link from "next/link";

import { Button } from "@/components/ui/button";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { purgeTrashed, restoreTrashed } from "@/interface/admin/trash/actions";
import { getAdminTrash } from "@/interface/admin/trash/trash-admin-read";
import { formatDeletedAt, groupTrash, purgeWarning, TRASH_KIND_LABELS } from "@/interface/admin/trash/trash-labels";

import { AreaHead } from "../_components/area-tabs";
import { SectionTitle } from "../_components/section-title";
import { DeleteButton, RestoreButton } from "../_components/row-actions";
import { EmptyState } from "../_components/empty-state";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

export default async function AdminTrashPage() {
  const actor = await requirePageSession();
  const items = await getAdminTrash();
  const canPurge = actor.role === "ADMIN";

  return (
    <div className="ad-page">
      <AreaHead
        area="ajustes"
        current="/admin/papelera"
        role={actor.role}
        action={
          canPurge ? (
            <Button asChild variant="line" className="bg-paper hover:bg-pale">
              <Link href="/admin/papelera/imagenes">Limpiar imágenes sin uso</Link>
            </Button>
          ) : undefined
        }
      />
      {items.length === 0 ? (
        <section className="ad-sheet">
          <EmptyState icon="trash">La papelera está vacía.</EmptyState>
        </section>
      ) : (
        groupTrash(items).map(({ kind, items: group }) => (
          <section key={kind} aria-labelledby={`trash-${kind}`} className="ad-sheet grid gap-3">
            <SectionTitle id={`trash-${kind}`}>{TRASH_KIND_LABELS[kind]}</SectionTitle>
            <ul className="ad-rows">
              {group.map((item) => (
                <li key={item.id} className="ad-row">
                  <div className="ad-name">
                    <h3>{item.title}</h3>
                    <p>Eliminado el {formatDeletedAt(item.deletedAt)}</p>
                  </div>
                  <div className="ad-tools">
                    <RestoreButton label={item.title} action={restoreTrashed.bind(null, kind, item.id)} />
                    {canPurge ? (
                      <DeleteButton
                        label={item.title}
                        warning={purgeWarning(kind)}
                        note="Esto no se puede deshacer."
                        triggerLabel="Eliminar definitivamente"
                        confirmLabel="Sí, eliminar definitivamente"
                        successMessage="Eliminado definitivamente."
                        compactOnMobile={false}
                        action={purgeTrashed.bind(null, kind, item.id)}
                      />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
