import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SEARCH_MAX_LENGTH } from "@/interface/admin/list-params";
import { FORUM_SEARCH_MIN_LENGTH, type ThreadFilter } from "@/interface/forum/forum-display";
import { feedHref } from "@/interface/forum/forum-links";

import { ForumSearchShortcut } from "./forum-search-shortcut";

export const LIST_SEARCH_ID = "buscar-preguntas";
const PANEL_FIELD_ID = "buscar-preguntas-panel";

interface ForumSearchProps {
  /** The slug the list is narrowed to, and its tab: a search stays in both, and starts at the first page. */
  category: string | undefined;
  filter: ThreadFilter;
  search: string;
  /** The copy a phone's bottom bar opens away from the list: a field of its own, without the «/» of the list's. */
  inPanel?: boolean;
}

/** The search of the list: a plain GET to it, so it works without scripts and a search is a URL to share. */
export function ForumSearch({ category, filter, search, inPanel = false }: ForumSearchProps) {
  // A GET form drops the query of its action, so what the list's link carries travels as hidden fields.
  const [action = "/foro", carried = ""] = feedHref({ category, filter }).split("?");
  const fieldId = inPanel ? PANEL_FIELD_ID : LIST_SEARCH_ID;

  return (
    <form role="search" method="get" action={action} className="fo-search">
      {[...new URLSearchParams(carried)].map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label htmlFor={fieldId} className="sr-only">
        Buscar en el foro
      </label>
      {/* The key: «Quitar búsqueda» navigates without a reload, and a field the reader typed in would keep its text. */}
      <Input
        key={search}
        id={fieldId}
        type="search"
        name="q"
        defaultValue={search}
        minLength={FORUM_SEARCH_MIN_LENGTH}
        maxLength={SEARCH_MAX_LENGTH}
        placeholder="Buscar"
        autoComplete="off"
        enterKeyHint="search"
        aria-keyshortcuts={inPanel ? undefined : "/"}
      />
      <Button type="submit" variant="quiet" size="icon" aria-label="Buscar">
        <Icon name="search" />
      </Button>
      {inPanel ? null : <ForumSearchShortcut fieldId={fieldId} />}
    </form>
  );
}
