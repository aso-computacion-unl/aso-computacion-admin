import type { ReactNode } from "react";

import { AuthorSeal } from "./author-seal";
import { MarkdownBody } from "./markdown-body";
import { PostTime } from "./post-time";

/** One row of the conversation. */
export const ROW = "border-b border-border py-7 md:py-9";

interface PostBylineProps {
  authorName: string;
  mine: boolean;
  createdAt: Date;
  editedAt: Date | null;
  now: Date;
}

/** Who wrote a post and when, the same over the question, the best answer and every reply. */
export function PostByline({ authorName, mine, createdAt, editedAt, now }: PostBylineProps) {
  return (
    <div className="flex items-center gap-3">
      <AuthorSeal name={authorName} />
      <p className="min-w-0 leading-snug">
        <strong className="block text-[1.0625rem] font-bold wrap-anywhere">
          {authorName}
          {mine ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
        </strong>
        <span className="text-muted-foreground">
          <PostTime date={createdAt} now={now} />
          {editedAt ? (
            <>
              {" · editado "}
              <PostTime date={editedAt} now={now} />
            </>
          ) : null}
        </span>
      </p>
    </div>
  );
}

interface PostCardProps extends PostBylineProps {
  /** The anchor of links to the reply. */
  id: string;
  body: string;
  /** The actions the viewer may take on it (react, edit, choose, report). */
  footer?: ReactNode;
}

/** A reply in the conversation. */
export function PostCard({ id, body, footer, ...byline }: PostCardProps) {
  return (
    <li className={ROW}>
      <article id={id} className="min-w-0">
        <PostByline {...byline} />
        <div className="mt-3 max-w-[66ch] text-lg md:ml-14 md:text-[1.1875rem]">
          <MarkdownBody source={body} />
        </div>
        {footer ? <footer className="mt-2 -ml-4.5 flex flex-wrap items-center md:ml-9.5">{footer}</footer> : null}
      </article>
    </li>
  );
}
