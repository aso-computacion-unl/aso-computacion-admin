import type { ReactNode } from "react";

import { AuthorSeal } from "./author-seal";
import { HIDDEN_POST_TEXT } from "./hidden-post-card";
import { MarkdownBody } from "./markdown-body";
import { PostByline, ROW } from "./post-card";

/** The best answer as shown, or `null` where the moderation hid it: then only its slot remains. */
export interface BestAnswerPost {
  authorName: string;
  mine: boolean;
  createdAt: Date;
  editedAt: Date | null;
  body: string;
}

/**
 * The best answer lifted right under the question: a framed sheet with its tab, the text large, who wrote it and the
 * actions the viewer may take on it. `id="mejor"` is where «Resuelto» and the conversation's pointer lead.
 */
export function BestAnswerSheet({ post, now, actions }: { post: BestAnswerPost | null; now: Date; actions?: ReactNode }) {
  return (
    <article id="mejor" aria-labelledby="mejor-titulo" className="scroll-mt-24 border-2 border-foreground">
      <h2 id="mejor-titulo" className="-mt-0.5 -ml-0.5 flex w-fit max-w-[calc(100%+4px)] items-center gap-2 bg-action px-3.5 py-2.5 font-mono text-[0.8125rem] leading-[1.3] font-medium tracking-[0.1em] text-on-action uppercase">
        <span aria-hidden="true" className="size-2 shrink-0 bg-sky" />
        Mejor respuesta · elegida por quien abrió el hilo
      </h2>
      {post ? (
        <div className="grid gap-x-[clamp(1.25rem,4.4vw,4rem)] gap-y-5 p-[clamp(1.25rem,2.6vw,2.5rem)] lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
          <div className="max-w-[48ch] text-[clamp(1.25rem,1.9vw,1.75rem)] leading-[1.35] font-semibold font-stretch-[110%] tracking-[-0.02em]">
            <MarkdownBody source={post.body} />
          </div>
          <div className="grid content-end justify-items-start gap-3.5">
            <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
              <AuthorSeal name={post.authorName} />
              <span className="flex flex-col">
                <PostByline authorName={post.authorName} mine={post.mine} createdAt={post.createdAt} editedAt={post.editedAt} now={now} />
              </span>
            </p>
            {actions ? <div className="-ml-3 flex flex-wrap items-center gap-1">{actions}</div> : null}
          </div>
        </div>
      ) : (
        <p className="p-[clamp(1.25rem,2.6vw,2.5rem)] text-mist">{HIDDEN_POST_TEXT}</p>
      )}
    </article>
  );
}

/** The best answer's own row in the conversation: it points up to the sheet instead of repeating the text. */
export function BestAnswerPointer({ id, post, now }: { id: string; post: BestAnswerPost | null; now: Date }) {
  return (
    <li className={ROW}>
      {post ? <AuthorSeal name={post.authorName} /> : <AuthorSeal icon="lock" />}
      <article id={id} className="min-w-0 scroll-mt-24">
        {post ? (
          <header className="flex min-h-11 flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <PostByline authorName={post.authorName} mine={post.mine} createdAt={post.createdAt} editedAt={post.editedAt} now={now} />
          </header>
        ) : null}
        <p className="mt-1.5 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2.5 text-mist">
          <span aria-hidden="true" className="size-3.5 shrink-0 border-2 border-foreground bg-sky" />
          <span>Es la mejor respuesta.</span>
          <a href="#mejor" className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-2 underline-offset-[6px] hover:decoration-sky">Verla arriba ↑</a>
        </p>
      </article>
    </li>
  );
}
