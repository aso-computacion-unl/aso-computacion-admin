import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { trashSocialLink, moveSocialLink, setSocialLinkPublished } from "@/interface/admin/socials/actions";
import { socialPlatformLabel } from "@/interface/admin/socials/platform-labels";
import { getAdminSocialLinks } from "@/interface/admin/socials/socials-admin-read";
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

export default async function AdminSocialLinksPage() {
  const { role } = await requirePageSession();
  const links = await getAdminSocialLinks();
  const tools = showListTools(links.length);

  return (
    <div className="ad-page">
      <AreaHead
        area="pagina"
        current="/admin/socials"
        role={role}
        action={
          <Button asChild>
            <Link href="/admin/socials/new">
              <Icon name="plus" />
              Agregar una red
            </Link>
          </Button>
        }
      />
      <section className="ad-sheet">
        {links.length === 0 ? (
          <EmptyState icon="share">Todavía no hay redes.</EmptyState>
        ) : (
          <BulkSelection kind="social" enabled={tools} items={links.map((link) => ({ id: link.id, label: link.label }))}>
            <ReorderableList kind="social" items={links.map((link) => ({ id: link.id, label: link.label }))} offset={0} total={links.length} enabled={true} label="Redes sociales, en el orden en que se muestran">
              {links.map((link, index) => (
                <OrderedRow
                  key={link.id}
                  id={link.id}
                  position={index + 1}
                  label={link.label}
                  editHref={`/admin/socials/${link.id}/edit`}
                  toggle={<PublishedToggle label={link.label} isPublished={link.isPublished} action={setSocialLinkPublished.bind(null, link.id)} />}
                  move={
                    <MoveButtons
                      label={link.label}
                      isFirst={index === 0}
                      isLast={index === links.length - 1}
                      position={index + 1}
                      total={links.length}
                      action={moveSocialLink.bind(null, link.id)}
                    />
                  }
                  remove={<TrashButton label={link.label} warning="¿Mover esta red a la papelera?" action={trashSocialLink.bind(null, link.id)} undo={restoreTrashed.bind(null, "social", link.id)} />}
                >
                  <h2>
                    <Link href={`/admin/socials/${link.id}/edit`} className="underline-offset-4 hover:underline">
                      {link.label}
                    </Link>
                  </h2>
                  <p>{link.handle}</p>
                  {link.label === socialPlatformLabel(link.platform) ? null : <p>{socialPlatformLabel(link.platform)}</p>}
                </OrderedRow>
              ))}
            </ReorderableList>
          </BulkSelection>
        )}
      </section>
    </div>
  );
}
