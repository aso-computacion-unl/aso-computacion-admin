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

import { CategoryRail } from "./_components/category-rail";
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

export const metadata: Metadata = { title: "Hilos" };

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
  // The feed carries only the names; the index also shows what each category is for and how many threads it has.
  const [feed, railCategories] = await Promise.all([
    orNotFound(getForumFeed({ categorySlug, state: filter, search, page: parsePageParam(pagina) })),
    orNotFound(getForumCategories()),
  ]);
  const { categories, category, items, counts, page, pageCount } = feed;
  const now = new Date();
  const threadCount = railCategories.reduce((sum, entry) => sum + entry.threadCount, 0);
  // What the folded index of a phone names: the list's category, or every category, with its threads.
  const inScope = category ? (railCategories.find((entry) => entry.slug === category.slug)?.threadCount ?? 0) : threadCount;
  // An empty tab's one way out is the other tab, when it has threads.
  const other = filter === "solved" ? "open" : "solved";
  const otherTab = counts[other];
  // An empty search ends with its own «Nuevo hilo»; every other list floats it on a phone.
  const docked = items.length > 0 || search === "";

  if (categories.length === 0) {
    return (
      <div data-wide className="pb-16">
        <ForumMast place="El foro de Computación" threadCount={0} categoryCount={0} title="Hilos" />
        <div className={`${FORUM_WRAP} pt-8`}>
          <div className="border-t-2 border-foreground">
            <ThreadListEmpty title="Todavía no hay categorías.">La directiva las irá creando. Vuelva pronto.</ThreadListEmpty>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-wide className="pb-16">
      <ForumMast
        place={category ? `Foro · ${category.name}` : "El foro de Computación"}
        threadCount={threadCount}
        categoryCount={railCategories.length}
        title={category?.name ?? "Hilos"}
        lede={
          category ? (
            category.description ? (
              <p data-slot="category-description" className="max-w-[40ch] pb-1.5 text-[clamp(1.125rem,1.5vw,1.3125rem)] text-mist wrap-anywhere">
                {category.description}
              </p>
            ) : null
          ) : (
            <p className="max-w-[40ch] pb-1.5 text-[clamp(1.125rem,1.5vw,1.3125rem)] text-mist">
              El foro de estudiantes de ASO Computación. <b className="font-semibold text-foreground">Pregunte, proponga, arme equipo.</b>
            </p>
          )
        }
        bar={
          <>
            <ThreadFilterTabs active={filter} hrefFor={(target) => feedHref({ category: category?.slug, filter: target, search })} counts={counts} />
            <ForumSearch category={category?.slug} filter={filter} search={search} />
            <div data-slot="new-thread" className={docked ? "new-thread-dock" : "forum-wide-only"}>
              <NewThreadMenu categories={categories} currentSlug={category?.slug} place={category?.name} />
            </div>
          </>
        }
      />

      {/* The index of categories (4/12) beside the threads (8/12); stacked on narrower screens. */}
      <div className={`${FORUM_WRAP} forum-list grid gap-x-[clamp(1.25rem,4.4vw,4rem)] gap-y-8 pt-[clamp(2rem,3.4vw,3.25rem)] lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:items-start`}>
        <section aria-labelledby="categorias-titulo" className="lg:sticky lg:top-24">
          <h2 id="categorias-titulo" className="forum-phone-unseen mb-3.5 font-mono text-sm font-medium tracking-[0.1em] text-mist uppercase">
            Categorías
          </h2>
          {/* A phone, upright or sideways, folds the index into one row that opens it (artboard 03); wider screens keep it open. */}
          <details className="group forum-phone-only">
            <summary className="grid min-h-14 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t-2 border-b border-t-foreground border-b-border pr-1 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">
                <span className="mb-0.5 block font-mono text-xs font-medium tracking-[0.1em] text-mist uppercase">Categoría</span>
                <strong className="font-display text-xl font-[760] font-stretch-[112%] tracking-[-0.02em] wrap-anywhere">
                  {category?.name ?? "Todas"} · {inScope} {inScope === 1 ? "hilo" : "hilos"}
                </strong>
              </span>
              <Icon name="chev" className="size-5 transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="[&_ol]:border-t-0">
              <CategoryRail categories={railCategories} active={category?.slug} filter={filter} search={search} />
            </div>
          </details>
          <div className="forum-wide-only">
            <CategoryRail categories={railCategories} active={category?.slug} filter={filter} search={search} />
          </div>
        </section>

        <section aria-labelledby="lista-titulo" className="@container min-w-0">
          {search !== "" && items.length > 0 ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6">
              <div className="min-w-0">
                <h2 id="lista-titulo" className="font-display text-xl font-[760] font-stretch-[112%] tracking-[-0.02em] wrap-anywhere">
                  {counts.open + counts.solved} {counts.open + counts.solved === 1 ? "hilo" : "hilos"} para &quot;{search}&quot;
                </h2>
                <p className="text-mist">
                  {counts.open} {stateWord("open", counts.open)}, {counts.solved} {stateWord("solved", counts.solved)}
                </p>
              </div>
              <Link href={feedHref({ category: category?.slug, filter })} className="inline-flex min-h-11 items-center text-mist underline underline-offset-4 hover:text-foreground">
                Quitar búsqueda
              </Link>
            </div>
          ) : (
            <h2 id="lista-titulo" className="sr-only">
              {filter === "solved" ? "Hilos resueltos" : "Hilos abiertos"}
            </h2>
          )}
          <div aria-hidden="true" className="thread-cols hidden min-h-11 items-center border-t-2 border-b border-t-foreground border-b-border font-mono text-xs font-medium tracking-[0.1em] text-mist uppercase @2xl:grid">
            <span className="[grid-area:t]">Hilo</span>
            <span className="[grid-area:a]">Autor</span>
            <span className="[grid-area:w]">Actividad</span>
            <span className="justify-self-end [grid-area:r]">Resp.</span>
          </div>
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
                Pruebe con menos palabras y revise las tildes: la búsqueda las distingue.
              </ThreadListEmpty>
              <StartThreadRow categories={categories} currentSlug={category?.slug} />
            </>
          ) : items.length === 0 ? (
            <ThreadListEmpty title={emptyTitle(filter, counts.open + counts.solved, category?.name)} action={otherTab > 0 ? <OtherTabLink filter={filter} count={otherTab} href={feedHref({ category: category?.slug, filter: other })} /> : null}>
              {emptyHint(filter, counts.open + counts.solved)}
            </ThreadListEmpty>
          ) : (
            <>
              <ul className="border-t-2 border-foreground @2xl:border-t-0">
                {items.map((thread, index) => (
                  <ThreadRow key={thread.id} thread={thread} now={now} index={index} category={category ? null : thread.category} />
                ))}
              </ul>
              <StartThreadRow categories={categories} currentSlug={category?.slug} docked />
            </>
          )}
          <Pagination page={page} pageCount={pageCount} hrefFor={(target) => feedHref({ category: category?.slug, filter, search, page: target })} />
        </section>
      </div>

      <div className={`${FORUM_WRAP} pt-[clamp(3.5rem,6vw,5.5rem)]`}>
        <ForumHowItWorks />
      </div>
    </div>
  );
}

function stateWord(state: ThreadFilter, count: number): string {
  const word = state === "solved" ? "resuelto" : "abierto";

  return count === 1 ? word : `${word}s`;
}

/** «Ver 1 resuelto», «Ver 2 abiertos»: the way out of an empty tab. */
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

  if (threadsInScope === 0) return `Todavía no hay hilos${where}.`;

  return `${filter === "solved" ? "No hay hilos resueltos" : "No hay hilos abiertos"}${where}.`;
}

/** Names the tab only when the other one has matches: otherwise there are none of either. */
function emptySearchTitle(filter: ThreadFilter, inOtherTab: number, search: string, categoryName: string | undefined): string {
  const threads = inOtherTab === 0 ? "hilos" : filter === "solved" ? "hilos resueltos" : "hilos abiertos";

  return `No hay ${threads} para "${search}"${categoryName ? ` en ${categoryName}` : ""}.`;
}

function emptyHint(filter: "open" | "solved", threadsInScope: number): string {
  if (threadsInScope === 0) return "Sea la primera persona en abrir uno.";

  return filter === "solved" ? "Un hilo queda resuelto cuando se marca su mejor respuesta." : "Todos los hilos ya están resueltos.";
}
