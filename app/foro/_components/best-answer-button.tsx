"use client";

import { useRouter } from "next/navigation";

import { Icon } from "@/components/icons";
import { setForumBestAnswer } from "@/interface/forum/forum-best-answer";

import { InlineError, useInlineAction } from "./use-inline-action";

/** For the author of a thread, on a reply: marks it as the best answer, or takes the mark back. The thread refreshes in place. */
export function BestAnswerButton({ threadId, replyId, isBest }: { threadId: string; replyId: string; isBest: boolean }) {
  const router = useRouter();
  const { pending, error, run } = useInlineAction();

  return (
    <>
      <button
        type="button"
        className="fo-tool"
        aria-disabled={pending || undefined}
        onClick={() =>
          run(
            () => setForumBestAnswer(threadId, isBest ? null : replyId),
            (result) => {
              if (result.success) router.refresh();
            },
          )
        }
      >
        <Icon name="check" className="size-4.5" />
        {isBest ? "Quitar mejor respuesta" : "Mejor respuesta"}
      </button>
      <InlineError message={error} />
    </>
  );
}
