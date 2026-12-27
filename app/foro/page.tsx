import type { Metadata } from "next";
import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { parseForumLandingError } from "@/interface/forum/forum-login-errors";
import { parseForumSearch, parsePageParam, parseThreadFilter, type ThreadFilter } from "@/interface/forum/forum-display";
import { feedHref } from "@/interface/forum/forum-links";
import { orNotFound } from "@/interface/forum/forum-page-errors";
import { parseForumReturnPath } from "@/interface/forum/forum-return-path";
import { getForumCategories, getForumFeed } from "@/interface/forum/forum-read";
import { hasSuspendedForumSession } from "@/interface/forum/forum-suspension";
import { getForumMember } from "@/interface/forum/require-forum-member";

import { CategoryTabs } from "./_components/category-tabs";
import { ForumHowItWorks } from "./_components/forum-how-it-works";
import { ForumMast } from "./_components/forum-mast";
import { ForumSearch } from "./_components/forum-search";
import { FORUM_WRAP } from "./_components/forum-wrap";
import { NewThreadMenu } from "./_components/new-thread-menu";
import { Pagination } from "./_components/pagination";
import { SignInGate } from "./_components/sign-in-gate";
import { StartThreadRow } from "./_components/start-thread-row";
import { SuspensionNotice } from "./_components/suspension-notice";
import { ThreadFilterTabs } from "./_components/thread-filter-tabs";
import { ThreadListEmpty } from "./_components/thread-list-empty";
import { ThreadRow } from "./_components/thread-row";

export const metadata: Metadata = { title: "Preguntas e ideas" };

const TITLE = "Pregunta lo tuyo.";
const LEDE = "Materias, proyectos, ideas: alguien de la carrera ya pasó por eso.";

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
  // The feed carries only the names; the page also shows what a category is for and how many threads each has.
  const [feed, railCategories] = await Promise.all([
    orNotFound(getForumFeed({ categorySlug, state: filter, search, page: parsePageParam(pagina) })),
    orNotFound(getForumCategories()),
  ]);
  const { categories, category, items, counts, page, pageCount } = feed;
  const now = new Date();
  const description = category ? railCategories.find((entry) => entry.slug === category.slug)?.description : LEDE;
  // An empty tab's one way out is the other tab, when it has threads.
  const other = filter === "solved" ? "open" : "solved";
  const otherTab = counts[other];

  if (categories.length === 0) {
    return (
      <div data-wide className="pb-16">
        <ForumMast title={TITLE} lede={LEDE} />
        <div className={`${FORUM_WRAP} pt-8`}>
          <ThreadListEmpty title="Todavía no hay categorías.">La directiva las irá creando. Vuelve pronto.</ThreadListEmpty>
        </div>
      </div>
    );
  }

  return (
    <div data-wide>
      <ForumMast
        title={category?.name ?? TITLE}
        lede={description}
        actions={
          <>
            <ForumSearch category={category?.slug} filter={filter} search={search} />
            <div data-slot="new-thread">
              <NewThreadMenu categories={categories} currentSlug={category?.slug} place={category?.name} />
            </div>
          </>
        }
      />

      <div className={`${FORUM_WRAP} pt-3 md:pt-6`}>
        {/* Every filter of the list in one place: the category and, at its end, the state. */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:border-b-2 md:border-ink">
          <div className="min-w-0 max-md:-mr-5 max-md:border-b-2 max-md:border-ink">
            <CategoryTabs categories={railCategories} active={category?.slug} filter={filter} search={search} />
          </div>
          <div className="max-md:mt-3 md:mb-2">
            <ThreadFilterTabs active={filter} hrefFor={(target) => feedHref({ category: category?.slug, filter: target, search })} counts={counts} />
          </div>
        </div>

        <section aria-labelledby="lista-titulo">
          {search !== "" && items.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-x-6 border-b border-border py-4">
              <div className="min-w-0">
                <h2 id="lista-titulo" className="text-xl leading-snug font-extrabold wrap-anywhere md:text-2xl">
                  {counts.open + counts.solved} {counts.open + counts.solved === 1 ? "resultado" : "resultados"} para &quot;{search}&quot;
                </h2>
                <p className="text-muted-foreground">
                  {counts.open} {stateWord("open", counts.open)}, {counts.solved} {stateWord("solved", counts.solved)}
                </p>
              </div>
              <Link href={feedHref({ category: category?.slug, filter })} className="inline-flex min-h-11 items-center font-semibold text-link underline underline-offset-4 hover:decoration-2">
                Quitar búsqueda
              </Link>
            </div>
          ) : (
            <h2 id="lista-titulo" className="sr-only">
              {filter === "solved" ? "Preguntas resueltas" : "Preguntas abiertas"}
            </h2>
          )}
          {items.length === 0 && search !== "" ? (
            <>
              <ThreadListEmpty
                title={emptySearchTitle(filter, otherTab, search, category?.name)}
                action={
                  <>
                    {otherTab > 0 ? <OtherTabLink filter={filter} count={otherTab} href={feedHref({ category: category?.slug, filter: other, search })} /> : null}
                    {category ? (
                      <Button asChild variant="line" className="text-center whitespace-normal">
                        <Link href={feedHref({ filter, search })}>Buscar en todas las categorías</Link>
                      </Button>
                    ) : null}
                    <Button asChild variant="line">
                      <Link href={feedHref({ category: category?.slug, filter })}>Quitar búsqueda</Link>
                    </Button>
                  </>
                }
              >
                Prueba con menos palabras y revisa las tildes: la búsqueda las distingue.
              </ThreadListEmpty>
              <StartThreadRow categories={categories} currentSlug={category?.slug} />
            </>
          ) : items.length === 0 ? (
            <ThreadListEmpty title={emptyTitle(filter, counts.open + counts.solved, category?.name)} action={otherTab > 0 ? <OtherTabLink filter={filter} count={otherTab} href={feedHref({ category: category?.slug, filter: other })} /> : null}>
              {emptyHint(filter, counts.open + counts.solved)}
            </ThreadListEmpty>
          ) : (
            <>
              <ul>
                {items.map((thread) => (
                  <ThreadRow key={thread.id} thread={thread} now={now} category={category ? null : thread.category} />
                ))}
              </ul>
              <StartThreadRow categories={categories} currentSlug={category?.slug} />
            </>
          )}
          <Pagination page={page} pageCount={pageCount} hrefFor={(target) => feedHref({ category: category?.slug, filter, search, page: target })} />
        </section>
      </div>

      <div className="mt-[clamp(1.5rem,3vw,3rem)]">
        <ForumHowItWorks />
      </div>
    </div>
  );
}

function stateWord(state: ThreadFilter, count: number): string {
  const word = state === "solved" ? "resuelta" : "abierta";

  return count === 1 ? word : `${word}s`;
}

/** «Ver 1 resuelta», «Ver 2 abiertas»: the way out of an empty state. */
function OtherTabLink({ filter, count, href }: { filter: ThreadFilter; count: number; href: string }) {
  return (
    <Button asChild variant="line">
      <Link href={href}>
        Ver {count} {stateWord(filter === "solved" ? "open" : "solved", count)}
        <Icon name="right" />
      </Link>
    </Button>
  );
}

function emptyTitle(filter: "open" | "solved", threadsInScope: number, categoryName: string | undefined): string {
  const where = categoryName ? ` en ${categoryName}` : "";

  if (threadsInScope === 0) return `Todavía no hay preguntas${where}.`;

  return `${filter === "solved" ? "No hay preguntas resueltas" : "No hay preguntas abiertas"}${where}.`;
}

/** Names the tab only when the other one has matches: otherwise there are none of either. */
function emptySearchTitle(filter: ThreadFilter, inOtherTab: number, search: string, categoryName: string | undefined): string {
  const threads = inOtherTab === 0 ? "preguntas" : filter === "solved" ? "preguntas resueltas" : "preguntas abiertas";

  return `No hay ${threads} para "${search}"${categoryName ? ` en ${categoryName}` : ""}.`;
}

function emptyHint(filter: "open" | "solved", threadsInScope: number): string {
  if (threadsInScope === 0) return "Haz la primera: seguro alguien más tiene la misma duda.";

  return filter === "solved" ? "Una pregunta queda resuelta cuando se marca su mejor respuesta." : "Todas las preguntas ya están resueltas.";
}
