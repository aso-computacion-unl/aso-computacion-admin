import Link from "next/link";

import { Icon } from "@/components/icons";
import type { ForumThreadListItemResult } from "@/application";

import { PostTime } from "./post-time";

interface ThreadRowProps {
  thread: ForumThreadListItemResult;
  now: Date;
  /** The category, on a list that mixes them; a category's own list leaves it out. */
  category?: { name: string } | null;
}

const TAG = "inline-flex w-fit items-center gap-1.5 rounded-xs px-2 py-1 text-[0.9375rem] leading-tight font-bold";

/** One question of the list, a ruled row that is the whole link: its title first and largest, who asked and when, and how it is going. */
export function ThreadRow({ thread, now, category }: ThreadRowProps) {
  const { replyCount, hasBestAnswer, locked } = thread;

  return (
    <li>
      <Link
        href={`/foro/hilo/${thread.id}`}
        className="group grid gap-x-10 gap-y-2.5 border-b border-border py-5 transition-colors duration-150 ease-out hover:bg-quiet focus-visible:-outline-offset-3 md:grid-cols-[minmax(0,1fr)_14rem] md:items-center md:py-6.5"
      >
        <span className="min-w-0">
          <strong className="block max-w-[44ch] text-[1.375rem] leading-[1.18] font-extrabold tracking-[-0.022em] text-balance wrap-anywhere decoration-2 underline-offset-4 group-hover:underline md:text-[clamp(1.5rem,2.1vw,1.875rem)]">
            {thread.title}
          </strong>{" "}
          <span className="mt-1.5 block text-muted-foreground md:text-[1.0625rem]">
            {category ? (
              <>
                <b className="font-semibold text-foreground">{category.name}</b>
                {" · "}
              </>
            ) : null}
            {thread.authorName}
            {thread.mine ? " (tú)" : null}
            {" · "}
            <PostTime date={thread.createdAt} now={now} />
          </span>
        </span>{" "}
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 md:flex-col md:items-start">
          {hasBestAnswer ? (
            <span className={`${TAG} bg-success-soft text-success`}>
              <Icon name="check" className="size-4 stroke-[2.5]" />
              Resuelta
            </span>
          ) : null}{" "}
          {locked ? (
            <span className={`${TAG} bg-line text-ink`}>
              <Icon name="lock" className="size-4" />
              Cerrada
            </span>
          ) : null}{" "}
          {replyCount > 0 ? (
            <span className="leading-snug">
              <b className="font-bold">
                {replyCount} {replyCount === 1 ? "respuesta" : "respuestas"}
              </b>
              <span className="text-muted-foreground md:block">
                <span className="md:hidden">, </span>
                {replyCount === 1 ? null : "la última "}
                <PostTime date={thread.lastActivityAt} now={now} />
              </span>
            </span>
          ) : locked || thread.mine ? (
            <span className="text-muted-foreground">Sin respuestas</span>
          ) : (
            <span className={`${TAG} bg-pale text-ink`}>Sé la primera respuesta</span>
          )}
        </span>
      </Link>
    </li>
  );
}
