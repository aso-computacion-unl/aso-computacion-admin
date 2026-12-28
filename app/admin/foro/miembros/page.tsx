import Link from "next/link";

import { FORUM_MEMBERS_PAGE_SIZE, type ForumMemberListItemResult } from "@/application/forum/forum-members.use-cases";
import { getAdminForumMembers, getAdminForumReports } from "@/interface/admin/forum/forum-moderation-read";
import { MEMBERS_PATH, memberListHref, parseMemberListParams, type MemberListParams } from "@/interface/admin/forum/member-list-params";
import { pluralize } from "@/interface/admin/publication-summary";
import { requirePageSession } from "@/interface/auth/require-page-session";
import { initialsOf } from "@/interface/forum/forum-display";

import { AreaHead } from "../../_components/area-tabs";
import { EmptyState } from "../../_components/empty-state";
import { ListSearch } from "../../_components/list-search";
import { Pager } from "../../_components/pager";
import { ReactivateButton } from "./_components/reactivate-button";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ estado?: string | string[]; q?: string | string[]; pagina?: string | string[] }>;

const FILTERS = [
  { filter: "all", label: "Todos" },
  { filter: "suspended", label: "Suspendidos" },
] as const;

function MemberRow({ member }: { member: ForumMemberListItemResult }) {
  const suspended = member.status === "SUSPENDED";

  return (
    <li data-slot="list-row" className="ad-row gap-x-3">
      <span aria-hidden="true" className="ad-avatar mr-0 size-11 text-base">
        {initialsOf(member.displayName)}
      </span>
      <div className="ad-name basis-40">
        <h2>{member.displayName}</h2>
        <p>{member.email}</p>
      </div>
      {suspended ? (
        <div className="ad-tools max-md:pl-14">
          <span className="ad-chip" data-tone="warn">
            Suspendido
          </span>
          <ReactivateButton memberId={member.id} name={member.displayName} />
        </div>
      ) : (
        <p className="max-md:pl-14 text-[0.9375rem] text-muted-foreground tabular-nums">{pluralize(member.postCount, "publicación", "publicaciones")}</p>
      )}
    </li>
  );
}

/** What the list says when it has no rows: the forum has no members yet, no account is suspended, or the search matched nobody. */
function MembersEmpty({ filter, search }: Pick<MemberListParams, "filter" | "search">) {
  if (search !== "") {
    return (
      <EmptyState
        icon="search"
        action={
          <Link href={memberListHref({ filter, search: "", page: 1 })} className="ad-link">
            Quitar la búsqueda
          </Link>
        }
      >
        Nadie con «{search}».
      </EmptyState>
    );
  }

  return filter === "suspended" ? <EmptyState icon="check">Nadie está suspendido.</EmptyState> : <EmptyState icon="users">Todavía no hay miembros. Aparecen al entrar al foro.</EmptyState>;
}

export default async function AdminForumMembersPage({ searchParams }: { searchParams: SearchParams }) {
  const { role } = await requirePageSession();
  const { filter, search, page } = parseMemberListParams(await searchParams);
  const other = filter === "all" ? "suspended" : "all";
  const [members, others, waiting] = await Promise.all([
    getAdminForumMembers({ filter, search, page }),
    getAdminForumMembers({ filter: other, search, page: 1 }),
    getAdminForumReports({ status: "open", page: 1 }),
  ]);
  const path = memberListHref({ filter, search: "", page: 1 });

  return (
    <div className="ad-page">
      <AreaHead area="foro" current={MEMBERS_PATH} role={role} waiting={waiting.total} />
      <section className="ad-sheet">
        <div className="ad-bar">
          <nav aria-label="Filtrar miembros">
            <ul className="ad-pills">
              {FILTERS.map((option) => (
                <li key={option.filter}>
                  <Link href={memberListHref({ filter: option.filter, search, page: 1 })} aria-current={option.filter === filter ? "true" : undefined}>
                    {option.label} <small className="tabular-nums">{(option.filter === filter ? members : others).total}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ListSearch path={path} filter="todos" search={search} label="miembros" />
        </div>
        {members.items.length === 0 ? (
          <MembersEmpty filter={filter} search={search} />
        ) : (
          <ul aria-label="Miembros del foro" className="ad-rows ad-people">
            {members.items.map((member) => (
              <MemberRow key={member.id} member={member} />
            ))}
          </ul>
        )}
        <Pager path={path} filter="todos" search={search} page={{ ...members, pageSize: FORUM_MEMBERS_PAGE_SIZE }} />
      </section>
    </div>
  );
}
