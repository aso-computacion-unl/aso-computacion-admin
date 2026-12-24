import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import type { ThreadStatus } from "@/interface/forum/forum-display";

import { AuthorSeal } from "./author-seal";
import { MarkdownBody } from "./markdown-body";
import { PostTime } from "./post-time";

const STRIP_CELL = "flex min-h-11 items-center gap-2.5 px-4 sm:px-5";

interface ThreadQuestionProps {
  /** The page's content width, shared with the sections under the band. */
  wrap: string;
  category: { name: string; href: string };
  thread: { title: string; body: string; authorName: string; mine: boolean; createdAt: Date; editedAt: Date | null; locked: boolean };
  status: ThreadStatus;
  replyCount: number;
  now: Date;
  /** What the viewer may do on the opening post. */
  actions: ReactNode;
}

/**
 * The question on the navy band: the way back to its category, the strip with the category, the age, the reply count
 * and the state, then the title and the text beside who opened the thread and the actions on it.
 */
export function ThreadQuestion({ wrap, category, thread, status, replyCount, now, actions }: ThreadQuestionProps) {
  return (
    // The band runs up behind the floating pill header (its height, 4.125rem, and its offset), as in the artboard.
    <section aria-labelledby="hilo-titulo" className="thread-band -mt-[calc(4.125rem+max(0.625rem,env(safe-area-inset-top)))] bg-deep pt-[calc(4.125rem+max(0.625rem,env(safe-area-inset-top)))] text-foreground">
      <div className={`${wrap} pt-4 pb-[clamp(3rem,5vw,5rem)] lg:pt-7`}>
        <Link href={category.href} className="mb-3 inline-flex min-h-11 items-center gap-2 font-mono text-sm font-medium tracking-[0.1em] uppercase underline-offset-[6px] hover:underline">
          <Icon name="left" className="size-4.5" />
          {category.name}
        </Link>

        <div className="flex flex-wrap items-stretch border-t-2 border-b border-t-foreground border-b-border font-mono text-[0.8125rem] font-medium tracking-[0.1em] text-mist uppercase sm:text-sm">
          <p className={`${STRIP_CELL} pl-0 sm:pl-0`}>
            <span aria-hidden="true" className="size-2 shrink-0 bg-sky" />
            {category.name}
          </p>
          {/* On a phone the strip keeps one line, as in the artboard: the count stays in the conversation's heading. */}
          <p className={`${STRIP_CELL} hidden border-l border-border sm:flex`}>
            <PostTime date={thread.createdAt} now={now} /> · {replyCount} {replyCount === 1 ? "respuesta" : "respuestas"}
          </p>
          <div className="ml-auto flex">
            {status === "open" ? (
              <span className={`${STRIP_CELL} font-bold text-ok`}>
                <Icon name="dot" className="size-4" />
                Abierto
              </span>
            ) : null}
            {status === "solved" ? (
              <a href="#mejor" className={`${STRIP_CELL} bg-action text-on-action no-underline underline-offset-4 hover:underline`}>
                <Icon name="merge" className="size-4.5" />
                Resuelto
              </a>
            ) : null}
            {thread.locked ? (
              <span className={`${STRIP_CELL} font-bold text-foreground`}>
                <Icon name="lock" className="size-4" />
                Cerrado
              </span>
            ) : null}
          </div>
        </div>

        <article className="grid gap-x-[clamp(1.25rem,4.4vw,4rem)] gap-y-8 pt-[clamp(1.75rem,3vw,2.75rem)] lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:items-end">
          <div className="min-w-0">
            <h1 id="hilo-titulo" className="font-display text-[clamp(2.125rem,4.6vw,4.5rem)] leading-[0.98] font-[830] font-stretch-[118%] tracking-[-0.05em] wrap-anywhere">
              {thread.title}
            </h1>
            <div className="mt-6 max-w-[46ch] text-[clamp(1.1875rem,1.6vw,1.5rem)] leading-[1.45]">
              <MarkdownBody source={thread.body} />
            </div>
          </div>
          <div className="grid min-w-0 justify-items-start gap-4">
            <p className="flex items-center gap-3.5 text-mist">
              <AuthorSeal name={thread.authorName} />
              <span>
                <strong className="font-semibold text-foreground">{thread.authorName}</strong>
                {thread.mine ? " (usted)" : null} · inició el hilo
                {thread.editedAt ? (
                  <span className="block font-mono text-sm tracking-[0.04em]">
                    editado <PostTime date={thread.editedAt} now={now} />
                  </span>
                ) : null}
              </span>
            </p>
            <div className="-ml-3 flex w-full flex-wrap items-center gap-1">{actions}</div>
          </div>
        </article>
      </div>
    </section>
  );
}
