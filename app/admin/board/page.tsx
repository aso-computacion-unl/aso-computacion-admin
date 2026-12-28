import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { thumbnailUrl } from "@/lib/cloudinary-thumbnail";
import { trashBoardMember, moveBoardMember, setBoardMemberPublished } from "@/interface/admin/board/actions";
import { getAdminBoardMembers } from "@/interface/admin/board/board-members-admin-read";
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

export default async function AdminBoardPage() {
  const { role } = await requirePageSession();
  const members = await getAdminBoardMembers();
  const tools = showListTools(members.length);

  return (
    <div className="ad-page">
      <AreaHead
        area="pagina"
        current="/admin/board"
        role={role}
        action={
          <Button asChild>
            <Link href="/admin/board/new">
              <Icon name="plus" />
              Agregar una persona
            </Link>
          </Button>
        }
      />
      <section className="ad-sheet">
        {members.length === 0 ? (
          <EmptyState icon="board">Todavía no hay personas.</EmptyState>
        ) : (
          <BulkSelection kind="board" enabled={tools} items={members.map((member) => ({ id: member.id, label: member.name }))}>
            <ReorderableList kind="board" items={members.map((member) => ({ id: member.id, label: member.name }))} offset={0} total={members.length} enabled={true} label="Integrantes de la directiva, en el orden en que se muestran">
              {members.map((member, index) => (
                <OrderedRow
                  key={member.id}
                  id={member.id}
                  position={index + 1}
                  label={member.name}
                  editHref={`/admin/board/${member.id}/edit`}
                  media={
                    member.photo ? (
                      // Remote Cloudinary asset, requested at thumbnail size; a plain <img> is enough in the admin.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumbnailUrl(member.photo.url, 112, 112)} alt="" loading="lazy" decoding="async" width={112} height={112} />
                    ) : undefined
                  }
                  toggle={<PublishedToggle label={member.name} isPublished={member.isPublished} action={setBoardMemberPublished.bind(null, member.id)} />}
                  move={
                    <MoveButtons
                      label={member.name}
                      isFirst={index === 0}
                      isLast={index === members.length - 1}
                      position={index + 1}
                      total={members.length}
                      action={moveBoardMember.bind(null, member.id)}
                    />
                  }
                  remove={
                    <TrashButton label={member.name} warning="¿Mover a esta persona a la papelera?" action={trashBoardMember.bind(null, member.id)} undo={restoreTrashed.bind(null, "board", member.id)} />
                  }
                >
                  <h2>
                    <Link href={`/admin/board/${member.id}/edit`} className="underline-offset-4 hover:underline">
                      {member.name}
                    </Link>
                  </h2>
                  <p>{member.role}</p>
                  {member.photo ? null : <p className="text-warning!">Falta la foto para publicar</p>}
                </OrderedRow>
              ))}
            </ReorderableList>
          </BulkSelection>
        )}
      </section>
    </div>
  );
}
