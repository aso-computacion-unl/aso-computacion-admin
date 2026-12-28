import type { ReactNode } from "react";

import { Icon } from "@/components/icons";

import { MarkdownBody } from "./markdown-body";
import { PostByline } from "./post-byline";

interface PostCardProps {
  /** The anchor of links to the reply. */
  id: string;
  authorName: string;
  mine: boolean;
  createdAt: Date;
  editedAt: Date | null;
  body: string;
  now: Date;
  /** The one the author of the question chose. */
  best: boolean;
  /** What the viewer may do with it (react, edit, choose, report). */
  tools: ReactNode;
}

/** A reply in the conversation; the best one says so and stands on green. */
export function PostCard({ id, authorName, mine, createdAt, editedAt, body, now, best, tools }: PostCardProps) {
  return (
    <li id={id} className={best ? "fo-reply is-best" : "fo-reply"}>
      {best ? (
        <p className="fo-best-mark">
          <Icon name="check" className="size-4.5" />
          Mejor respuesta
        </p>
      ) : null}
      <PostByline authorName={authorName} mine={mine} createdAt={createdAt} editedAt={editedAt} now={now} />
      <MarkdownBody source={body} />
      <div className="fo-tools">{tools}</div>
    </li>
  );
}
