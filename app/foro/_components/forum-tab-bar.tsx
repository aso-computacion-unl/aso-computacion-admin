"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { parseForumSearch, parseThreadFilter } from "@/interface/forum/forum-display";
import { newThreadHref } from "@/interface/forum/forum-links";

import { ForumSearch, LIST_SEARCH_ID } from "./forum-search";
import { FORUM_TAB, FORUM_TAB_MAIN, ForumTabFace } from "./forum-tab";
import { goToReplyForm, REPLY_ID } from "./reply-target";

const LIST_PATH = "/foro";

interface ForumTabBarProps {
  /** Where a question can be published; with none there is no «Preguntar». */
  categories: { slug: string; name: string }[];
  /** The account menu, with the look of a tab. */
  account: ReactNode;
}

/**
 * A member's bottom bar on a phone, on every forum page: the list, the search, a new question (the reply form, in a
 * thread that takes replies) and the account. forum.css shows it only there, picks «Preguntar» or «Responder» and slides
 * the bar away while a field has the focus. On the list «Buscar» goes to its field; elsewhere the search opens at the top
 * of the screen, beside the bar in the markup and not inside it: the keyboard covers what is fixed at the bottom, and the
 * bar takes along what it holds.
 */
export function ForumTabBar({ categories, account }: ForumTabBarProps) {
  const pathname = usePathname();
  const query = useSearchParams();
  const [searching, setSearching] = useState(false);
  const searchTab = useRef<HTMLButtonElement>(null);
  const searchPanel = useRef<HTMLDivElement>(null);
  const searchPanelId = useId();

  // Outside the list a search starts from every question.
  const list = pathname === LIST_PATH ? query : new URLSearchParams();
  const listCategory = list.get("categoria") || undefined;
  const writingIn = categories.find((category) => pathname === newThreadHref(category.slug));
  // The category can still be changed in the form.
  const target = writingIn ?? categories.find((category) => category.slug === listCategory) ?? categories[0];

  useEffect(() => {
    if (!searching) return;

    const close = () => {
      // The bar stays hidden while a field has the focus, and a hidden button cannot take it.
      searchPanel.current?.querySelector<HTMLInputElement>('input[type="search"]')?.blur();
      setSearching(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      searchTab.current?.focus();
    };
    const closeOutside = (event: Event) => {
      const at = event.target as Node | null;
      if (!searchPanel.current?.contains(at) && !searchTab.current?.contains(at)) close();
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [searching]);

  function toggleSearch() {
    const listField = document.getElementById(LIST_SEARCH_ID);

    if (listField) {
      listField.focus();
      return;
    }

    // Rendered before the tap ends: iOS opens the keyboard only for a focus made within the gesture.
    flushSync(() => setSearching(!searching));
    if (!searching) searchPanel.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  }

  return (
    <>
      <div
        ref={searchPanel}
        id={searchPanelId}
        hidden={!searching}
        className="forum-search-panel forum-phone-only fixed right-[max(0.75rem,env(safe-area-inset-right))] left-[max(0.75rem,env(safe-area-inset-left))] z-40 rounded-card border-2 border-foreground bg-background p-2"
      >
        <ForumSearch inPanel category={listCategory} filter={parseThreadFilter(list.get("estado") ?? undefined)} search={parseForumSearch(list.get("q") ?? undefined)} />
      </div>
      <nav
        aria-label="Foro"
        className="forum-tab-bar forum-phone-only fixed inset-x-0 bottom-0 z-40 bg-paper"
      >
        <ul className="grid auto-cols-fr grid-flow-col gap-0.5">
          <li>
            <Link href={LIST_PATH} aria-current={pathname === LIST_PATH || pathname.startsWith("/foro/hilo/") ? "page" : undefined} className={FORUM_TAB}>
              <ForumTabFace icon="msg">Inicio</ForumTabFace>
            </Link>
          </li>
          <li>
            <button ref={searchTab} type="button" aria-expanded={searching} aria-controls={searchPanelId} onClick={toggleSearch} className={FORUM_TAB}>
              <ForumTabFace icon="search">Buscar</ForumTabFace>
            </button>
          </li>
          {target ? (
            <li className="forum-tab-new">
              <Link href={newThreadHref(target.slug)} aria-current={writingIn ? "page" : undefined} className={FORUM_TAB_MAIN}>
                <ForumTabFace icon="plus">Preguntar</ForumTabFace>
              </Link>
            </li>
          ) : null}
          <li className="forum-tab-reply">
            <a href={`#${REPLY_ID}`} onClick={(event) => goToReplyForm(event, REPLY_ID)} className={FORUM_TAB_MAIN}>
              <ForumTabFace icon="edit">Responder</ForumTabFace>
            </a>
          </li>
          <li>{account}</li>
        </ul>
      </nav>
    </>
  );
}
