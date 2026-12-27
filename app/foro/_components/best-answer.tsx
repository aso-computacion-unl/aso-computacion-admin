import type { ReactNode } from "react";

import { Brackets } from "@/components/brand/brackets";

import { HiddenPostNote } from "./hidden-post-card";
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
 * The best answer right under the question, held by the brackets: what the page is about once the question is solved.
 * `id="mejor"` is where «Resuelta» and the conversation's pointer lead.
 */
export function BestAnswerSheet({ post, now, actions }: { post: BestAnswerPost | null; now: Date; actions?: ReactNode }) {
  return (
    <article id="mejor" aria-labelledby="mejor-titulo">
      <Brackets className="-mx-2 sm:mx-0 lg:[--u:0.9px]">
        <h2 id="mejor-titulo" className="text-[clamp(1.5rem,2.6vw,2.25rem)] leading-tight font-extrabold tracking-[-0.03em]">
          Mejor respuesta
        </h2>
        <p className="text-muted-foreground">La eligió quien hizo la pregunta.</p>
        <div className="mt-5">
          {post ? (
            <>
              <div className="mb-5 max-w-[60ch] text-[clamp(1.1875rem,1.7vw,1.5rem)] font-medium">
                <MarkdownBody source={post.body} />
              </div>
              <PostByline {...post} now={now} />
              {actions ? <div className="mt-2 -ml-4.5 flex flex-wrap items-center">{actions}</div> : null}
            </>
          ) : (
            <HiddenPostNote />
          )}
        </div>
      </Brackets>
    </article>
  );
}

/** The best answer's own row in the conversation: it points up to it instead of repeating the text. */
export function BestAnswerPointer({ id, post, now }: { id: string; post: BestAnswerPost | null; now: Date }) {
  return (
    <li className={ROW}>
      <article id={id} className="min-w-0">
        {post ? <PostByline {...post} now={now} /> : <HiddenPostNote />}
        <p className={`mt-1 flex flex-wrap items-center gap-x-3 text-lg ${post ? "md:ml-14" : ""}`}>
          Es la mejor respuesta.
          <a href="#mejor" className="inline-flex min-h-11 items-center font-semibold text-link underline underline-offset-4 hover:decoration-2">
            Verla arriba ↑
          </a>
        </p>
      </article>
    </li>
  );
}
