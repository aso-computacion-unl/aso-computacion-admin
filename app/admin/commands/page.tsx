import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { trashCommand, moveCommand, setCommandPublished } from "@/interface/admin/commands/actions";
import { getAdminCommandsCounts, getAdminCommandsPage } from "@/interface/admin/commands/commands-admin-read";
import { listCriteria, parseListParams, showListTools } from "@/interface/admin/list-params";
import { restoreTrashed } from "@/interface/admin/trash/actions";
import { requirePageSession } from "@/interface/auth/require-page-session";

import { ListSearch } from "../_components/list-search";
import { BulkSelection } from "../_components/bulk-selection";
import { OrderedRow } from "../_components/ordered-row";
import { AreaHead } from "../_components/area-tabs";
import { ReorderableList } from "../_components/reorderable-list";
import { Pager } from "../_components/pager";
import { TrashButton, MoveButtons, PublishedToggle } from "../_components/row-actions";
import { FilterEmpty } from "../_components/status-filter";
import { EmptyState } from "../_components/empty-state";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

const LIST_PATH = "/admin/commands";

export default async function AdminCommandsPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; pagina?: string | string[] }> }) {
  const { role } = await requirePageSession();
  const params = await searchParams;
  const { search, page: requestedPage } = parseListParams(params);
  const [page, counts] = await Promise.all([getAdminCommandsPage(listCriteria("todos", search), requestedPage), getAdminCommandsCounts()]);
  const commands = page.items;
  // A place in the whole list is only known while it is shown whole: a search hides neighbours, so it hides positions and moves too.
  const searching = search !== "";
  const offset = (page.page - 1) * page.pageSize;
  // `counts` are the whole list's, whatever the search; the page's own total is the match count.
  const listTotal = counts.published + counts.draft;
  const tools = showListTools(listTotal, { search });

  return (
    <div className="ad-page">
      <AreaHead
        area="pagina"
        current="/admin/commands"
        role={role}
        action={
          <Button asChild>
            <Link href="/admin/commands/new">
              <Icon name="plus" />
              Agregar un comando
            </Link>
          </Button>
        }
      />
      <section className="ad-sheet">
        {listTotal === 0 ? (
          <EmptyState icon="merge">Todavía no hay comandos.</EmptyState>
        ) : (
          <>
            {tools ? <div className="ad-bar"><ListSearch path={LIST_PATH} filter="todos" search={search} label="comandos" /></div> : null}
            {commands.length === 0 ? <FilterEmpty path={LIST_PATH} filter="todos" search={search} /> : null}
            {commands.length > 0 ? (
              <BulkSelection kind="command" enabled={tools} items={commands.map((item) => ({ id: item.id, label: item.command }))}>
                <ReorderableList kind="command" items={commands.map((item) => ({ id: item.id, label: item.command }))} offset={offset} total={page.total} enabled={!searching} label="Comandos, en el orden en que se muestran">
                  {commands.map((item, index) => (
                    <OrderedRow
                      key={item.id}
                      id={item.id}
                      position={searching ? null : offset + index + 1}
                      label={item.command}
                      editHref={`/admin/commands/${item.id}/edit`}
                      toggle={<PublishedToggle label={item.command} isPublished={item.isPublished} action={setCommandPublished.bind(null, item.id)} />}
                      move={
                        searching ? undefined : (
                          <MoveButtons
                            label={item.command}
                            isFirst={offset + index === 0}
                            isLast={offset + index === page.total - 1}
                            position={offset + index + 1}
                            total={page.total}
                            action={moveCommand.bind(null, item.id)}
                          />
                        )
                      }
                      remove={<TrashButton label={item.command} warning="¿Mover este comando a la papelera?" action={trashCommand.bind(null, item.id)} undo={restoreTrashed.bind(null, "command", item.id)} />}
                    >
                      <h2>
                        <Link href={`/admin/commands/${item.id}/edit`} className="underline-offset-4 hover:underline">
                          {item.command}
                        </Link>
                      </h2>
                      <p className="line-clamp-2">{item.description}</p>
                    </OrderedRow>
                  ))}
                </ReorderableList>
              </BulkSelection>
            ) : null}
            <Pager path={LIST_PATH} filter="todos" search={search} page={page} />
          </>
        )}
      </section>
    </div>
  );
}
