import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";

import { Icon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { feedHref } from "@/interface/forum/forum-links";
import { orNotFound } from "@/interface/forum/forum-page-errors";
import { getForumReactions } from "@/interface/forum/forum-reactions-read";
import { getForumCategories, getForumDraftOwner, getForumSameCategory, getForumThread } from "@/interface/forum/forum-read";

import { BestAnswerButton } from "../../_components/best-answer-button";
import { EditPost } from "../../_components/edit-post";
import { ForumFrame } from "../../_components/forum-frame";
import { HiddenPostCard } from "../../_components/hidden-post-card";
import { MarkdownBody } from "../../_components/markdown-body";
import { MoreQuestions } from "../../_components/more-questions";
import { PostByline } from "../../_components/post-byline";
import { PostCard } from "../../_components/post-card";
import { ReactionButton } from "../../_components/reaction-button";
import { ReplyForm } from "../../_components/reply-form";
import { ReportButton } from "../../_components/report-button";
import { ThreadStatus } from "../../_components/thread-status";

/** A longer conversation shows its start and its end; what is between opens on request. */
const WHOLE_CONVERSATION = 10;
const AT_EACH_END = 3;

// A visitor is sent to the sign-in with this path, so signing in brings them back to the thread.
const threadPath = (id: string) => `/foro/hilo/${encodeURIComponent(id)}`;

// The title and the page share one read per request.
const loadThread = cache((id: string) => orNotFound(getForumThread(id, threadPath(id))));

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
  const { category, thread, replies } = await loadThread(id);
  const [reactions, memberId, categories, others] = await Promise.all([
    orNotFound(getForumReactions(id, threadPath(id))),
    getForumDraftOwner(threadPath(id)),
    getForumCategories(threadPath(id)),
    getForumSameCategory({ categorySlug: category.slug, threadId: id }, threadPath(id)),
  ]);
  const now = new Date();
  // A hidden reply keeps its place as a placeholder but is not counted: it is not something the student can read.
  const shownReplies = replies.filter((reply) => !("hidden" in reply)).length;
  // The best answer goes first. One the moderation hid is a placeholder like any other, in its own place.
  const best = replies.find((reply) => reply.isBest && !("hidden" in reply));
  const conversation = best ? [best, ...replies.filter((reply) => reply !== best)] : replies;
  const folded = conversation.length > WHOLE_CONVERSATION ? conversation.slice(AT_EACH_END, -AT_EACH_END) : [];
  // Keyed by what the server last said, so a refresh resets the control to it.
  const replyReaction = (replyId: string) => {
    const reaction = reactions.replies[replyId] ?? { count: 0, mine: false };

    return <ReactionButton key={`${reaction.count}:${reaction.mine}`} target={{ kind: "reply", id: replyId }} count={reaction.count} mine={reaction.mine} />;
  };
  const replyActions = (reply: { id: string; mine: boolean; body: string; isBest: boolean }) => (
    <>
      {replyReaction(reply.id)}
      {/* The server refuses edits and choices on a locked thread, so they are not offered there. */}
      {reply.mine && !thread.locked ? <EditPost target={{ kind: "reply", id: reply.id, threadId: thread.id, body: reply.body }} memberId={memberId} /> : null}
      {thread.mine && !thread.locked ? <BestAnswerButton threadId={thread.id} replyId={reply.id} isBest={reply.isBest} /> : null}
      {reply.mine ? null : <ReportButton target={{ kind: "reply", id: reply.id }} />}
    </>
  );

  const replyRow = (reply: (typeof replies)[number]) => {
    const anchor = `respuesta-${reply.id}`;

    if ("hidden" in reply) return <HiddenPostCard key={reply.id} id={anchor} />;

    return (
      <PostCard
        key={reply.id}
        id={anchor}
        authorName={reply.authorName}
        mine={reply.mine}
        createdAt={reply.createdAt}
        editedAt={reply.editedAt}
        body={reply.body}
        now={now}
        best={reply.isBest}
        tools={replyActions(reply)}
      />
    );
  };

  return (
    <ForumFrame
      nav={{ categories: categories.map(({ slug, name }) => ({ slug, name })), active: category.slug }}
      side={others.length > 0 ? <MoreQuestions title={`Más de ${category.name}`} threads={others} now={now} /> : undefined}
    >
      <Link href={feedHref({ category: category.slug })} className="fo-link">
        <Icon name="left" className="size-4.5" />
        {category.name}
      </Link>

      <article aria-labelledby="hilo-titulo" className="fo-post">
        <PostByline authorName={thread.authorName} mine={thread.mine} createdAt={thread.createdAt} editedAt={thread.editedAt} now={now} />
        <h1 id="hilo-titulo">{thread.title}</h1>
        <MarkdownBody source={thread.body} />
        <div className="fo-tools">
          <ReactionButton key={`${reactions.thread.count}:${reactions.thread.mine}`} target={{ kind: "thread", id: thread.id }} count={reactions.thread.count} mine={reactions.thread.mine} />
          <span className="fo-pill">
            <Icon name="msg" className="size-4.5" />
            {shownReplies}
            <span className="sr-only"> {shownReplies === 1 ? "respuesta" : "respuestas"}</span>
          </span>
          <ThreadStatus solved={thread.bestReplyId !== null} locked={thread.locked} />
          {thread.mine && !thread.locked ? <EditPost target={{ kind: "thread", id: thread.id, threadId: thread.id, title: thread.title, body: thread.body }} memberId={memberId} /> : null}
          {thread.mine ? null : <ReportButton target={{ kind: "thread", id: thread.id }} />}
        </div>
      </article>

      {thread.locked ? (
        <p className="fo-notice">
          <Icon name="lock" />
          Conversación cerrada.
        </p>
      ) : (
        <ReplyForm threadId={thread.id} memberId={memberId} />
      )}

      {conversation.length > 0 ? (
        <section aria-labelledby="conversacion">
          <h2 id="conversacion" className="sr-only">
            Respuestas
          </h2>
          <ol className="fo-replies">
            {folded.length > 0 ? (
              <>
                {conversation.slice(0, AT_EACH_END).map(replyRow)}
                <li>
                  {/* The browser opens it by itself for a link to a reply inside, and for a search in the page. */}
                  <details className="group fo-fold">
                    <summary className={cn(buttonVariants({ variant: "line" }), "w-full bg-wash-deep")}>
                      <Icon name="chev" className="transition-transform duration-150 group-open:rotate-180" />
                      <span className="group-open:hidden">Ver {folded.length} respuestas más</span>
                      <span className="hidden group-open:inline">Ocultar {folded.length} respuestas</span>
                    </summary>
                    <ol className="fo-replies mt-2.5">{folded.map(replyRow)}</ol>
                  </details>
                </li>
                {conversation.slice(-AT_EACH_END).map(replyRow)}
              </>
            ) : (
              conversation.map(replyRow)
            )}
          </ol>
        </section>
      ) : null}
    </ForumFrame>
  );
}
