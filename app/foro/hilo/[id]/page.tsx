import type { Metadata } from "next";
import { cache } from "react";

import { threadStatus } from "@/interface/forum/forum-display";
import { feedHref } from "@/interface/forum/forum-links";
import { orNotFound } from "@/interface/forum/forum-page-errors";
import { getForumReactions } from "@/interface/forum/forum-reactions-read";
import { getForumDraftOwner, getForumThread } from "@/interface/forum/forum-read";

import { AuthorSeal } from "../../_components/author-seal";
import { BestAnswerButton } from "../../_components/best-answer-button";
import { BestAnswerPointer, BestAnswerSheet } from "../../_components/best-answer";
import { EditPost } from "../../_components/edit-post";
import { HiddenPostCard } from "../../_components/hidden-post-card";
import { PostCard } from "../../_components/post-card";
import { ReactionButton } from "../../_components/reaction-button";
import { ReplyForm } from "../../_components/reply-form";
import { ReplyPill } from "../../_components/reply-pill";
import { ReportButton } from "../../_components/report-button";
import { ThreadQuestion } from "../../_components/thread-question";

// A visitor is sent to the sign-in with this path, so signing in brings them back to the thread.
const threadPath = (id: string) => `/foro/hilo/${encodeURIComponent(id)}`;

// The title and the page share one read per request.
const loadThread = cache((id: string) => orNotFound(getForumThread(id, threadPath(id))));

// The page fills the width under the top bar (`data-wide`): the band runs edge to edge and everything sits in this column.
const WRAP = "mx-auto w-full max-w-[90rem] px-[clamp(1.25rem,4.4vw,4rem)]";
// The block around the reply form: the pill leads to it and hides while it is on screen.
const REPLY_ID = "responder";

interface ThreadPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ThreadPageProps): Promise<Metadata> {
  const { thread } = await loadThread((await params).id);

  return { title: thread.title };
}

// Reads the session cookie: never prerendered.
export const dynamic = "force-dynamic";

export default async function ThreadPage({ params }: ThreadPageProps) {
  const { id } = await params;
  const [{ category, thread, replies }, reactions, memberId] = await Promise.all([loadThread(id), orNotFound(getForumReactions(id, threadPath(id))), getForumDraftOwner(threadPath(id))]);
  const now = new Date();
  const status = threadStatus({ hasBestAnswer: thread.bestReplyId !== null, locked: thread.locked });
  // A hidden reply keeps its place as a placeholder but is not counted: it is not something the student can read.
  const shownReplies = replies.filter((reply) => !("hidden" in reply)).length;
  const best = replies.find((reply) => reply.isBest);
  const bestPost = best && !("hidden" in best) ? best : null;
  const anchor = (replyId: string) => `respuesta-${replyId}`;
  // Keyed by what the server last said, so a refresh resets the control to it.
  const replyReaction = (replyId: string) => {
    const reaction = reactions.replies[replyId] ?? { count: 0, mine: false };

    return <ReactionButton key={`${reaction.count}:${reaction.mine}`} target={{ kind: "reply", id: replyId }} count={reaction.count} mine={reaction.mine} />;
  };
  const replyActions = (reply: { id: string; mine: boolean; body: string; isBest: boolean }) => (
    <>
      {replyReaction(reply.id)}
      {/* The server refuses edits and choices on a locked thread, so they are not offered there. */}
      {reply.mine && !thread.locked ? <EditPost target={{ kind: "reply", id: reply.id, threadId: thread.id, body: reply.body }} /> : null}
      {thread.mine && !thread.locked ? <BestAnswerButton threadId={thread.id} replyId={reply.id} isBest={reply.isBest} /> : null}
      {reply.mine ? null : <ReportButton target={{ kind: "reply", id: reply.id }} />}
    </>
  );

  return (
    <div data-wide className="pb-16">
      <ThreadQuestion
        wrap={WRAP}
        category={{ name: category.name, href: feedHref({ category: category.slug }) }}
        thread={thread}
        status={status}
        replyCount={shownReplies}
        now={now}
        actions={
          <>
            <ReactionButton key={`${reactions.thread.count}:${reactions.thread.mine}`} target={{ kind: "thread", id: thread.id }} count={reactions.thread.count} mine={reactions.thread.mine} />
            {thread.mine && !thread.locked ? <EditPost target={{ kind: "thread", id: thread.id, threadId: thread.id, title: thread.title, body: thread.body }} /> : null}
            {thread.mine ? null : <ReportButton target={{ kind: "thread", id: thread.id }} />}
          </>
        }
      />

      {best ? (
        <div className={`${WRAP} pt-[clamp(2.5rem,4.4vw,4rem)]`}>
          <BestAnswerSheet post={bestPost} now={now} actions={bestPost ? replyActions(bestPost) : undefined} />
        </div>
      ) : null}

      <section aria-labelledby="conversacion" className={`${WRAP} pt-[clamp(3rem,5vw,5rem)]`}>
        <h2 id="conversacion" className="mb-3.5 font-mono text-sm font-medium tracking-[0.1em] text-mist uppercase">
          La conversación · {shownReplies} {shownReplies === 1 ? "respuesta" : "respuestas"}
        </h2>
        {/* With no replies yet the rule alone closes the heading; an empty list would be announced as one. */}
        {replies.length > 0 ? (
          <ol className="border-t-2 border-foreground">
            {replies.map((reply) => {
              if (reply.isBest) return <BestAnswerPointer key={reply.id} id={anchor(reply.id)} post={bestPost} now={now} />;
              if ("hidden" in reply) return <HiddenPostCard key={reply.id} id={anchor(reply.id)} />;

              return (
                <PostCard key={reply.id} id={anchor(reply.id)} authorName={reply.authorName} mine={reply.mine} createdAt={reply.createdAt} editedAt={reply.editedAt} body={reply.body} now={now} footer={replyActions(reply)} />
              );
            })}
          </ol>
        ) : (
          <hr className="border-t-2 border-foreground" />
        )}

        <div id={REPLY_ID} className="mt-[clamp(2.25rem,3.6vw,3.5rem)] grid scroll-mt-24 grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 sm:gap-x-5.5">
          <AuthorSeal icon={thread.locked ? "lock" : "reply"} dashed={!thread.locked} />
          {thread.locked ? (
            <div className="border border-border px-5 py-4 text-mist">
              <strong className="block text-foreground">Hilo cerrado por la moderación</strong>
              Se puede leer, pero ya no admite respuestas nuevas.
            </div>
          ) : (
            <ReplyForm threadId={thread.id} memberId={memberId} />
          )}
        </div>
      </section>

      {thread.locked ? null : <ReplyPill formId={REPLY_ID} authorName={thread.authorName} mine={thread.mine} replyCount={shownReplies} />}
    </div>
  );
}
