import type { ReactNode } from "react";

import { AuthorSeal } from "./author-seal";
import { MarkdownBody } from "./markdown-body";
import { PostTime } from "./post-time";

/** One row of the conversation: the seal, then who wrote it and when, the text and the actions under it. */
export const ROW = "grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 border-b border-border py-6 sm:gap-x-5.5";

/** Who wrote a post and when, as the conversation's rows and the best-answer sheet show it. */
export function PostByline({ authorName, mine, createdAt, editedAt, now }: { authorName: string; mine: boolean; createdAt: Date; editedAt: Date | null; now: Date }) {
  return (
    <>
      <strong className="font-semibold">
        {authorName}
        {mine ? <span className="font-normal text-mist"> (usted)</span> : null}
      </strong>
      <span className="font-mono text-sm tracking-[0.04em] text-mist">
        <PostTime date={createdAt} now={now} />
        {editedAt ? (
          <>
            {" · editado "}
            <PostTime date={editedAt} now={now} />
          </>
        ) : null}
      </span>
    </>
  );
}

interface PostCardProps {
  /** The anchor of links to the reply. */
  id: string;
  authorName: string;
  mine: boolean;
  createdAt: Date;
  editedAt: Date | null;
  body: string;
  now: Date;
  /** The actions the viewer may take on it (react, edit, choose, report). */
  footer?: ReactNode;
}

/** A reply in the conversation. */
export function PostCard({ id, authorName, mine, createdAt, editedAt, body, now, footer }: PostCardProps) {
  return (
    <li className={ROW}>
      <AuthorSeal name={authorName} />
      <article id={id} className="min-w-0 scroll-mt-24">
        <header className="flex min-h-11 flex-wrap items-center gap-x-3.5 gap-y-1.5">
          <PostByline authorName={authorName} mine={mine} createdAt={createdAt} editedAt={editedAt} now={now} />
        </header>
        <div className="mt-1.5 max-w-[62ch] text-lg sm:text-xl sm:leading-[1.55]">
          <MarkdownBody source={body} />
        </div>
        {footer ? <footer className="mt-1.5 -ml-3 flex flex-wrap items-center gap-1">{footer}</footer> : null}
      </article>
    </li>
  );
}
