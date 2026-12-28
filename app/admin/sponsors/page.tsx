import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { thumbnailUrl } from "@/lib/cloudinary-thumbnail";
import { moveSponsor, setSponsorPublished, trashSponsor } from "@/interface/admin/sponsors/actions";
import { getAdminSponsors } from "@/interface/admin/sponsors/sponsors-admin-read";
import { restoreTrashed } from "@/interface/admin/trash/actions";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { showListTools } from "@/interface/admin/list-params";

import { BulkSelection } from "../_components/bulk-selection";
import { OrderedRow } from "../_components/ordered-row";
import { AreaHead } from "../_components/area-tabs";
import { ReorderableList } from "../_components/reorderable-list";
import { MoveButtons, PublishedToggle, TrashButton } from "../_components/row-actions";
import { EmptyState } from "../_components/empty-state";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

export default async function AdminSponsorsPage() {
  const { role } = await requirePageSession();
  const sponsors = await getAdminSponsors();
  const tools = showListTools(sponsors.length);

  return (
    <div className="ad-page">
      <AreaHead
        area="pagina"
        current="/admin/sponsors"
        role={role}
        action={
          <Button asChild>
            <Link href="/admin/sponsors/new">
              <Icon name="plus" />
              Agregar un aliado
            </Link>
          </Button>
        }
      />
      <section className="ad-sheet">
        {sponsors.length === 0 ? (
          <EmptyState icon="image">Todavía no hay aliados.</EmptyState>
        ) : (
          <BulkSelection kind="sponsor" enabled={tools} items={sponsors.map((sponsor) => ({ id: sponsor.id, label: sponsor.name }))}>
            <ReorderableList kind="sponsor" items={sponsors.map((sponsor) => ({ id: sponsor.id, label: sponsor.name }))} offset={0} total={sponsors.length} enabled={true} label="Aliados y patrocinadores, en el orden en que se muestran">
            {sponsors.map((sponsor, index) => (
              <OrderedRow
                key={sponsor.id}
                id={sponsor.id}
                position={index + 1}
                label={sponsor.name}
                editHref={`/admin/sponsors/${sponsor.id}/edit`}
                media={
                  sponsor.logo ? (
                    // Remote Cloudinary asset, requested at thumbnail size; a plain <img> is enough in the admin.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbnailUrl(sponsor.logo.url, 112, 112)} alt="" loading="lazy" decoding="async" width={112} height={112} className="object-contain! p-1" />
                  ) : undefined
                }
                toggle={<PublishedToggle label={sponsor.name} isPublished={sponsor.isPublished} action={setSponsorPublished.bind(null, sponsor.id)} />}
                move={
                  <MoveButtons
                    label={sponsor.name}
                    isFirst={index === 0}
                    isLast={index === sponsors.length - 1}
                    position={index + 1}
                    total={sponsors.length}
                    action={moveSponsor.bind(null, sponsor.id)}
                  />
                }
                remove={<TrashButton label={sponsor.name} warning="¿Mover a este aliado a la papelera?" action={trashSponsor.bind(null, sponsor.id)} undo={restoreTrashed.bind(null, "sponsor", sponsor.id)} />}
              >
                <h2>
                  <Link href={`/admin/sponsors/${sponsor.id}/edit`} className="underline-offset-4 hover:underline">
                    {sponsor.name}
                  </Link>
                </h2>
                <p>{sponsor.url ?? "Sin enlace"}</p>
                {sponsor.logo ? null : <p className="text-warning!">Falta el logo para publicar</p>}
              </OrderedRow>
            ))}
          </ReorderableList>
          </BulkSelection>
        )}
      </section>
    </div>
  );
}
