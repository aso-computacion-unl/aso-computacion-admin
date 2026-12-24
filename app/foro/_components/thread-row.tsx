import Link from "next/link";
import type { CSSProperties } from "react";

import { Icon } from "@/components/icons";
import type { ForumThreadListItemResult } from "@/application";
import { threadStatus } from "@/interface/forum/forum-display";

import { CategoryChip } from "./category-chip";
import { PostTime } from "./post-time";
import { ThreadStatusIcon } from "./thread-status-icon";

interface ThreadRowProps {
  thread: ForumThreadListItemResult;
  now: Date;
  /** The category tag, on a list that mixes categories; a category's own list leaves it out. */
  category?: { slug: string; name: string } | null;
  /** Its place in the list, for the rows' staggered entrance. */
  index: number;
}

/**
 * One thread of the list (S12): a ruled row that is the whole link. `.thread-cols` (forum.css) lays it out: on a narrow
 * list the title, then the author and the activity in one line under it, the reply count on the right; on a wide one
 * each has its column, under the list's head.
 */
export function ThreadRow({ thread, now, category, index }: ThreadRowProps) {
  const status = threadStatus(thread);
  const author = (
    <>
      {thread.authorName}
      {thread.mine ? <span className="text-mist"> (usted)</span> : null}
    </>
  );

  return (
    <li className="forum-settle" style={{ "--i": Math.min(index, 12) } as CSSProperties}>
      <Link
        href={`/foro/hilo/${thread.id}`}
        className="group thread-cols border-b border-border py-4.5 transition-[background-color,padding] duration-200 hover:bg-card hover:px-3 focus-visible:-outline-offset-2 @2xl:min-h-23 @2xl:py-5"
      >
        <ThreadStatusIcon status={status} />
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 [grid-area:t]">
          <strong className="font-display text-xl leading-[1.18] font-[740] font-stretch-[110%] tracking-[-0.022em] wrap-anywhere decoration-sky decoration-2 underline-offset-5 group-hover:underline @2xl:text-[clamp(1.25rem,1.6vw,1.5rem)]">
            {thread.title}
          </strong>
          {category ? <CategoryChip category={category} /> : null}
          {/* Closed by the moderation: said in words too; the glyph already says it when the thread is not solved. */}
          {thread.locked ? (
            <span aria-hidden={status === "locked" || undefined} className="inline-flex items-center gap-1.5 font-mono text-xs tracking-[0.1em] text-mist uppercase">
              <Icon name="lock" className="size-3.5" />
              Cerrado
            </span>
          ) : null}
        </span>
        <span className="hidden min-w-0 truncate @2xl:block @2xl:[grid-area:a]">{author}</span>
        <span className="hidden font-mono text-sm tracking-[0.04em] text-mist @2xl:block @2xl:[grid-area:w]">
          <PostTime date={thread.lastActivityAt} now={now} />
        </span>
        <span className="inline-flex items-center justify-end gap-1.5 self-center font-mono text-xl tracking-[-0.04em] [grid-area:r] @2xl:text-[1.375rem]">
          <Icon name="msg" className="size-4 text-mist" />
          {thread.replyCount}
          <span className="sr-only"> {thread.replyCount === 1 ? "respuesta" : "respuestas"}</span>
        </span>
        <span className="text-sm leading-snug text-mist [grid-area:m] @2xl:hidden">
          {author} · actividad <PostTime date={thread.lastActivityAt} now={now} />
        </span>
      </Link>
    </li>
  );
}
