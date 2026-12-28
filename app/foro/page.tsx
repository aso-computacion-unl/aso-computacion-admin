import type { Metadata } from "next";
import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { parseForumLandingError } from "@/interface/forum/forum-login-errors";
import { parseForumSearch, parsePageParam, parseThreadFilter, type ThreadFilter } from "@/interface/forum/forum-display";
import { feedHref, newThreadHref } from "@/interface/forum/forum-links";
import { orNotFound } from "@/interface/forum/forum-page-errors";
import { parseForumReturnPath } from "@/interface/forum/forum-return-path";
import { getForumFeed, getForumWaiting } from "@/interface/forum/forum-read";
import { hasSuspendedForumSession } from "@/interface/forum/forum-suspension";
import { getForumMember } from "@/interface/forum/require-forum-member";

import { ForumFrame } from "./_components/forum-frame";
import { ForumMessage } from "./_components/forum-message";
import { ForumSearch } from "./_components/forum-search";
import { MoreQuestions } from "./_components/more-questions";
import { Pagination } from "./_components/pagination";
import { SignInGate } from "./_components/sign-in-gate";
import { SuspensionNotice } from "./_components/suspension-notice";
import { ThreadFilterTabs } from "./_components/thread-filter-tabs";
import { ThreadRow } from "./_components/thread-row";

export const metadata: Metadata = { title: "Preguntas" };

// Reads the session cookie: never prerendered.
export const dynamic = "force-dynamic";

type Param = string | string[] | undefined;

interface ForumHomePageProps {
  searchParams: Promise<{ error?: Param; next?: Param; estado?: Param; categoria?: Param; pagina?: Param; q?: Param }>;
}

export default async function ForumHomePage({ searchParams }: ForumHomePageProps) {
  const [member, { error, next, estado, categoria, pagina, q }] = await Promise.all([getForumMember(), searchParams]);

  // Not `getForumFeed` first: it sends a visitor to /foro, which is this page.
  if (!member) {
    const returnTo = parseForumReturnPath(typeof next === "string" ? next : null) ?? undefined;

    // Only words: the guard above has already refused this request, and a suspended member gets no forum from here either.
    if (await hasSuspendedForumSession()) {
      return <SuspensionNotice next={returnTo} />;
    }

    return <SignInGate problem={parseForumLandingError(error)} next={returnTo} />;
  }

  const filter = parseThreadFilter(estado);
  const categorySlug = typeof categoria === "string" && categoria !== "" ? categoria : undefined;
  const search = parseForumSearch(q);
  const [feed, waiting] = await Promise.all([
    orNotFound(getForumFeed({ categorySlug, filter, search, page: parsePageParam(pagina) })),
    // Under «Sin responder» they are the list itself.
    filter === "unanswered" ? [] : getForumWaiting(),
  ]);
  const { categories, category, items, total, page, pageCount } = feed;
  const target = category ?? categories[0];
  const now = new Date();

  if (!target) {
    return (
      <ForumMessage title="El foro todavía no tiene categorías.">
        <p>La directiva las va a crear. Vuelve pronto.</p>
      </ForumMessage>
    );
  }

  return (
    <ForumFrame nav={{ categories, active: category?.slug, filter, search }} side={waiting.length > 0 ? <MoreQuestions title="Sin responder" threads={waiting} now={now} /> : undefined}>
      <div className="fo-head">
        <h1>{category?.name ?? "Foro"}</h1>
        <div className="forum-wide-only">
          <Button asChild>
            <Link href={newThreadHref(target.slug)}>
              <Icon name="plus" />
              Preguntar
            </Link>
          </Button>
        </div>
      </div>
      <ForumSearch category={category?.slug} filter={filter} search={search} />
      <ThreadFilterTabs active={filter} hrefFor={(tab) => feedHref({ category: category?.slug, filter: tab, search })} />

      {search ? (
        <div className="flex flex-wrap items-center justify-between gap-x-6">
          <p role="status">
            {total} {total === 1 ? "pregunta" : "preguntas"} para «{search}»
          </p>
          <Link href={feedHref({ category: category?.slug, filter })} className="fo-link">
            Quitar búsqueda
          </Link>
        </div>
      ) : null}

      {items.length > 0 ? (
        <ul aria-label="Preguntas" className="fo-feed">
          {items.map((thread) => (
            <ThreadRow key={thread.id} thread={thread} now={now} showCategory={!category} />
          ))}
        </ul>
      ) : (
        <div data-slot="list-empty" className="fo-empty">
          <h2>{emptyTitle(filter, search)}</h2>
          <div className="fo-actions">
            <Button asChild>
              <Link href={newThreadHref(target.slug, search)}>{search ? "Preguntar esto" : "Preguntar"}</Link>
            </Button>
            {search && (category || filter !== "recent") ? (
              <Button asChild variant="line">
                <Link href={feedHref({ search })}>Buscar en todo el foro</Link>
              </Button>
            ) : null}
          </div>
        </div>
      )}
      <Pagination page={page} pageCount={pageCount} hrefFor={(number) => feedHref({ category: category?.slug, filter, search, page: number })} />
    </ForumFrame>
  );
}

/** Under a tab the search only looked there: it cannot say that nobody asked. */
function emptyTitle(filter: ThreadFilter, search: string): string {
  if (search) return filter === "unanswered" || filter === "solved" ? "Aquí no hay ninguna así." : "Nadie lo ha preguntado todavía.";
  if (filter === "unanswered") return "No queda ninguna sin responder.";
  if (filter === "solved") return "Todavía no hay preguntas resueltas.";

  return "Aquí todavía no hay preguntas.";
}
