"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { replyToForumThread } from "@/interface/forum/forum-posting";

import { ForumField, SubmitError } from "./form-feedback";
import { replyDraftKey } from "./forum-drafts";
import { MarkdownEditor } from "./markdown-editor";
import { useForumForm } from "./use-forum-form";

const BODY_MAX = 5000;

/** The reply box at the end of a thread. A published reply clears it and refreshes the thread in place. `memberId` owns the draft kept while writing. */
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
    <form onSubmit={handleSubmit} noValidate className="grid gap-4 bg-quiet px-5 py-6 md:px-8 md:py-8">
      <ForumField id={`${id}-body`} label="Tu respuesta" hint="Puedes dar formato con los botones o con Markdown." error={errors.body}>
        {(describedBy) => (
          <MarkdownEditor
            id={`${id}-body`}
            name="body"
            value={values.body}
            onChange={(value) => setValue("body", value)}
            rows={5}
            maxLength={BODY_MAX}
            placeholder="Cuenta cómo lo resolviste o por dónde empezar."
            required
            aria-describedby={describedBy}
            aria-invalid={errors.body ? true : undefined}
          />
        )}
      </ForumField>
      <SubmitError result={state} returnTo={`/foro/hilo/${encodeURIComponent(threadId)}`} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div aria-live="polite" className="text-muted-foreground">
          {state?.success ? (
            <p className="flex items-center gap-1.5 font-semibold text-success">
              <Icon name="check" className="size-4 stroke-[2.25]" />
              Respuesta publicada.
            </p>
          ) : (
            <p>Se publica con el nombre de tu cuenta de Google.</p>
          )}
        </div>
        <Button type="submit" busy={pending} aria-disabled={pending || undefined} className="min-h-13 px-6 text-lg max-sm:w-full">
          <Icon name="reply" />
          {pending ? "Publicando…" : "Responder"}
        </Button>
      </div>
    </form>
  );
}
