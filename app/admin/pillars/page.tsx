import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { thumbnailUrl } from "@/lib/cloudinary-thumbnail";
import { trashPillar, movePillar, setPillarPublished } from "@/interface/admin/pillars/actions";
import { getAdminPillars } from "@/interface/admin/pillars/pillars-admin-read";
import { restoreTrashed } from "@/interface/admin/trash/actions";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { showListTools } from "@/interface/admin/list-params";

import { BulkSelection } from "../_components/bulk-selection";
import { OrderedRow } from "../_components/ordered-row";
import { AreaHead } from "../_components/area-tabs";
import { ReorderableList } from "../_components/reorderable-list";
import { TrashButton, MoveButtons, PublishedToggle } from "../_components/row-actions";
import { EmptyState } from "../_components/empty-state";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

export default async function AdminPillarsPage() {
  const { role } = await requirePageSession();
  const pillars = await getAdminPillars();
  const tools = showListTools(pillars.length);

  return (
    <div className="ad-page">
      <AreaHead
        area="pagina"
        current="/admin/pillars"
        role={role}
        action={
          <Button asChild>
            <Link href="/admin/pillars/new">
              <Icon name="plus" />
              Agregar una idea
            </Link>
          </Button>
        }
      />
      <section className="ad-sheet">
        {pillars.length === 0 ? (
          <EmptyState icon="pillars">Todavía no hay ideas.</EmptyState>
        ) : (
          <BulkSelection kind="pillar" enabled={tools} items={pillars.map((pillar) => ({ id: pillar.id, label: pillar.title }))}>
            <ReorderableList kind="pillar" items={pillars.map((pillar) => ({ id: pillar.id, label: pillar.title }))} offset={0} total={pillars.length} enabled={true} label="Qué hacemos, en el orden en que se muestran">
              {pillars.map((pillar, index) => (
                <OrderedRow
                  key={pillar.id}
                  id={pillar.id}
                  position={index + 1}
                  label={pillar.title}
                  editHref={`/admin/pillars/${pillar.id}/edit`}
                  media={
                    pillar.image ? (
                      // Remote Cloudinary asset, requested at thumbnail size; a plain <img> is enough in the admin.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumbnailUrl(pillar.image.url, 112, 112)} alt="" loading="lazy" decoding="async" width={112} height={112} />
                    ) : undefined
                  }
                  toggle={<PublishedToggle label={pillar.title} isPublished={pillar.isPublished} action={setPillarPublished.bind(null, pillar.id)} />}
                  move={
                    <MoveButtons
                      label={pillar.title}
                      isFirst={index === 0}
                      isLast={index === pillars.length - 1}
                      position={index + 1}
                      total={pillars.length}
                      action={movePillar.bind(null, pillar.id)}
                    />
                  }
                  remove={
                    <TrashButton label={pillar.title} warning="¿Mover esta idea a la papelera?" action={trashPillar.bind(null, pillar.id)} undo={restoreTrashed.bind(null, "pillar", pillar.id)} />
                  }
                >
                  <h2>
                    <Link href={`/admin/pillars/${pillar.id}/edit`} className="underline-offset-4 hover:underline">
                      {pillar.title}
                    </Link>
                  </h2>
                  <p className="line-clamp-2">{pillar.word}. {pillar.text}</p>
                </OrderedRow>
              ))}
            </ReorderableList>
          </BulkSelection>
        )}
      </section>
    </div>
  );
}
