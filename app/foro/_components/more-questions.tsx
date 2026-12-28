import Link from "next/link";

import type { ForumFeedItemResult } from "@/application";

import { PostTime } from "./post-time";

/** A short list of other questions beside the page. Nothing when there is none. */
export function MoreQuestions({ title, threads, now }: { title: string; threads: ForumFeedItemResult[]; now: Date }) {
  return threads.length > 0 ? (
    <section className="fo-sheet">
      <h2>{title}</h2>
      <ul className="fo-more">
        {threads.map((thread) => (
          <li key={thread.id}>
            <Link href={`/foro/hilo/${thread.id}`}>
              <b>{thread.title}</b>{" "}
              <span>
                {thread.category ? `${thread.category.name}, ` : null}
                <PostTime date={thread.createdAt} now={now} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ) : null;
}
