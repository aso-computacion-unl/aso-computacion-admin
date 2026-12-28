"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { replyToForumThread } from "@/interface/forum/forum-posting";

import { ForumField, SubmitError } from "./form-feedback";
import { replyDraftKey } from "./forum-drafts";
import { MarkdownEditor } from "./markdown-editor";
import { REPLY_ID } from "./reply-target";
import { useForumForm } from "./use-forum-form";

const BODY_MAX = 5000;

/** The reply box right under the question: one line that opens when it is used (forum.css). A published reply clears it and refreshes the thread in place. `memberId` owns the draft kept while writing. */
export function ReplyForm({ threadId, memberId }: { threadId: string; memberId: string }) {
  const router = useRouter();
  const id = useId();
  const { values, setValue, reset, handleSubmit, state, pending, errors } = useForumForm((previous, formData) => replyToForumThread(threadId, previous, formData), { body: "" }, { key: replyDraftKey(threadId), memberId });

  useEffect(() => {
    if (state?.success) {
      reset();
      router.refresh();
    }
    // `state` is a new object per submit; `reset` only restores the constants above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form id={REPLY_ID} onSubmit={handleSubmit} noValidate className="fo-composer">
      <ForumField id={`${id}-body`} label="Tu respuesta" labelHidden error={errors.body}>
        {(describedBy) => (
          <MarkdownEditor
            id={`${id}-body`}
            name="body"
            value={values.body}
            onChange={(value) => setValue("body", value)}
            rows={4}
            maxLength={BODY_MAX}
            placeholder="Escribe tu respuesta"
            required
            aria-describedby={describedBy}
            aria-invalid={errors.body ? true : undefined}
          />
        )}
      </ForumField>
      <SubmitError result={state} returnTo={`/foro/hilo/${encodeURIComponent(threadId)}`} />
      <div className="fo-composer-foot flex justify-end">
        <Button type="submit" size="sm" busy={pending} aria-disabled={pending || undefined}>
          {pending ? "Publicando…" : "Responder"}
        </Button>
      </div>
      <div aria-live="polite" className="empty:hidden">
        {state?.success ? (
          <p className="fo-best-mark px-2">
            <Icon name="check" className="size-4.5" />
            Respuesta publicada.
          </p>
        ) : null}
      </div>
    </form>
  );
}
