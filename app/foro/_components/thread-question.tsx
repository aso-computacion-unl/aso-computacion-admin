import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import type { ThreadStatus } from "@/interface/forum/forum-display";

import { FORUM_BAND, FORUM_WRAP } from "./forum-wrap";
import { MarkdownBody } from "./markdown-body";
import { PostByline } from "./post-card";

const TAG = "inline-flex min-h-11 items-center gap-2 font-bold";

interface ThreadQuestionProps {
  category: { name: string; href: string };
  thread: { title: string; body: string; authorName: string; mine: boolean; createdAt: Date; editedAt: Date | null; locked: boolean };
  status: ThreadStatus;
  now: Date;
  /** What the viewer may do on the opening post. */
  actions: ReactNode;
}

/** The question on the blue band: the way back to its category and its state, the title, who asks, the text and the actions on it. */
export function ThreadQuestion({ category, thread, status, now, actions }: ThreadQuestionProps) {
  return (
    <section aria-labelledby="pregunta-titulo" data-ground="blue" className={FORUM_BAND}>
      <div className={`${FORUM_WRAP} pt-3 pb-[clamp(1rem,1.6vw,1.5rem)] lg:pt-6`}>
        <div className="flex flex-wrap items-center justify-between gap-x-6">
          <Link href={category.href} className="inline-flex min-h-11 items-center gap-2 text-[1.0625rem] font-semibold underline-offset-4 hover:underline">
            <Icon name="left" className="size-5" />
            {category.name}
          </Link>
          <div className="flex flex-wrap items-center gap-x-5">
            {status === "open" ? <span className={TAG}>Abierta</span> : null}
            {status === "solved" ? (
              <a href="#mejor" className={`${TAG} rounded bg-pale px-4 text-ink hover:bg-paper`}>
                <Icon name="check" className="size-5 stroke-[2.5]" />
                <span>
                  Resuelta<span className="max-sm:sr-only">: ver la respuesta</span>
                </span>
              </a>
            ) : null}
            {thread.locked ? (
              <span className={TAG}>
                <Icon name="lock" className="size-5" />
                Cerrada
              </span>
            ) : null}
          </div>
        </div>

        <article className="mt-3 min-w-0">
          <h1 id="pregunta-titulo" className="max-w-[26ch] text-[clamp(2rem,4.6vw,4.25rem)] leading-[1.02] font-extrabold tracking-[-0.04em] text-balance wrap-anywhere">
            {thread.title}
          </h1>
          <div className="mt-5">
            <PostByline authorName={thread.authorName} mine={thread.mine} createdAt={thread.createdAt} editedAt={thread.editedAt} now={now} />
          </div>
          <div className="mt-5 max-w-[62ch] text-[clamp(1.125rem,1.5vw,1.375rem)]">
            <MarkdownBody source={thread.body} />
          </div>
          <div className="mt-3 -ml-4.5 flex flex-wrap items-center">{actions}</div>
        </article>
      </div>
    </section>
  );
}
