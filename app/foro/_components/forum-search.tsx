import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SEARCH_MAX_LENGTH } from "@/interface/admin/list-params";
import { FORUM_SEARCH_MIN_LENGTH, type ThreadFilter } from "@/interface/forum/forum-display";
import { feedHref } from "@/interface/forum/forum-links";
import { cn } from "@/lib/utils";

import { ForumSearchShortcut } from "./forum-search-shortcut";

const FIELD_ID = "buscar-hilos";
const PANEL_FIELD_ID = "buscar-hilos-panel";

interface ForumSearchProps {
  /** The slug the list is narrowed to, and its tab: a search stays in both, and starts at the first page. */
  category: string | undefined;
  filter: ThreadFilter;
  search: string;
  /** The copy a phone's bottom bar opens on every forum page: a field of its own, without the «/» of the list's, which it replaces there. */
  inPanel?: boolean;
}

/** The search of the thread list: a plain GET to it, so it works without scripts and a search is a URL to share. */
export function ForumSearch({ category, filter, search, inPanel = false }: ForumSearchProps) {
  // A GET form drops the query of its action, so what the list's link carries travels as hidden fields.
  const [action = "/foro", carried = ""] = feedHref({ category, filter }).split("?");
  const fieldId = inPanel ? PANEL_FIELD_ID : FIELD_ID;

  return (
    <form role="search" method="get" action={action} className={cn("flex min-w-0 items-center gap-2", !inPanel && "forum-wide-only md:flex-1 md:basis-72 lg:max-w-lg")}>
      {[...new URLSearchParams(carried)].map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label htmlFor={fieldId} className="sr-only">
        Buscar hilos
      </label>
      <div className="relative min-w-0 flex-1">
        {/* The key: «Quitar búsqueda» navigates without a reload, and a field the reader typed in would keep its text. */}
        <Input
          key={search}
          id={fieldId}
          type="search"
          name="q"
          defaultValue={search}
          minLength={FORUM_SEARCH_MIN_LENGTH}
          maxLength={SEARCH_MAX_LENGTH}
          placeholder="Buscar hilos"
          autoComplete="off"
          enterKeyHint="search"
          aria-keyshortcuts={inPanel ? undefined : "/"}
          className="peer text-base"
        />
        {inPanel ? null : <ForumSearchShortcut fieldId={fieldId} />}
      </div>
      <Button type="submit" variant="line" className="shrink-0 max-md:size-11 max-md:p-0">
        <Icon name="search" className="md:hidden" />
        <span className="max-md:sr-only">Buscar</span>
      </Button>
    </form>
  );
}
