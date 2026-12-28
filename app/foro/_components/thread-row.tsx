import Link from "next/link";

import type { ForumFeedItemResult } from "@/application";
import { Icon } from "@/components/icons";
import { postExcerpt } from "@/interface/forum/forum-excerpt";

import { PostByline } from "./post-byline";
import { ReactionButton } from "./reaction-button";
import { ThreadStatus } from "./thread-status";

/** One question of the feed: a card whose title is the link, with how it starts, its «Me sirvió», its answers and its state. */
export function ThreadRow({ thread, now, showCategory }: { thread: ForumFeedItemResult; now: Date; showCategory: boolean }) {
  const excerpt = postExcerpt(thread.body);

  return (
    <li className="fo-post fo-row">
      <PostByline authorName={thread.authorName} mine={thread.mine} createdAt={thread.createdAt} now={now} where={showCategory ? thread.category?.name : undefined} />
      <h2>
        <Link href={`/foro/hilo/${thread.id}`}>{thread.title}</Link>
      </h2>
      {excerpt ? <p className="fo-start">{excerpt}</p> : null}
      <div className="fo-tools">
        <ReactionButton key={`${thread.reactions.count}:${thread.reactions.mine}`} target={{ kind: "thread", id: thread.id }} count={thread.reactions.count} mine={thread.reactions.mine} />
        <span className="fo-pill">
          <Icon name="msg" className="size-4.5" />
          {thread.replyCount}
          <span className="sr-only"> {thread.replyCount === 1 ? "respuesta" : "respuestas"}</span>
        </span>
        <ThreadStatus solved={thread.hasBestAnswer} locked={thread.locked} />
      </div>
    </li>
  );
}
