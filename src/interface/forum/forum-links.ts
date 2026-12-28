import { THREAD_FILTER_PARAM, type ThreadFilter } from "./forum-display";

/** The URL of the forum home list. The default tab, every category and the first page are left out, and so is an empty search. */
export function feedHref(options: { category?: string; filter?: ThreadFilter; search?: string; page?: number } = {}): string {
  const query = new URLSearchParams();

  if (options.category) query.set("categoria", options.category);
  if (options.filter && options.filter !== "recent") query.set("estado", THREAD_FILTER_PARAM[options.filter]);
  if (options.search) query.set("q", options.search);
  if (options.page && options.page > 1) query.set("pagina", String(options.page));

  const suffix = query.toString();

  return `/foro${suffix ? `?${suffix}` : ""}`;
}

/** Where a question is written, in its category; what was typed to search can start its title. */
export function newThreadHref(slug: string, title = ""): string {
  return `/foro/c/${encodeURIComponent(slug)}/nuevo${title ? `?${new URLSearchParams({ titulo: title })}` : ""}`;
}
