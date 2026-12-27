"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { feedHref } from "@/interface/forum/forum-links";
import { createForumThread } from "@/interface/forum/forum-posting";

import { ForumField, SubmitError } from "./form-feedback";
import { threadDraftKey } from "./forum-drafts";
import { FORUM_BAND, FORUM_WRAP } from "./forum-wrap";
import { MarkdownBody } from "./markdown-body";
import { MarkdownEditor } from "./markdown-editor";
import { useForumForm } from "./use-forum-form";

const TITLE_MAX = 120;
const BODY_MAX = 10000;

interface NewThreadFormProps {
  categorySlug: string;
  /** Owns the draft kept while writing. */
  memberId: string;
  /** The head of the page, on the blue band over the title. */
  children?: ReactNode;
}

/** The composer: the title written large on the blue band, as the question will show it; under it the text with its preview, and the way back to the category. */
export function NewThreadForm({ categorySlug, memberId, children }: NewThreadFormProps) {
  const router = useRouter();
  const id = useId();
  const { values, setValue, handleSubmit, state, pending, errors } = useForumForm((previous, formData) => createForumThread(categorySlug, previous, formData), { title: "", body: "" }, { key: threadDraftKey(categorySlug), memberId });
  const published = state?.success === true;

  useEffect(() => {
    if (state?.success && state.id) router.push(`/foro/hilo/${state.id}`);
  }, [state, router]);

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div data-ground="blue" className={FORUM_BAND}>
        <div className={`${FORUM_WRAP} pt-3 pb-[clamp(1.75rem,3vw,2.75rem)] lg:pt-6`}>
          {children}
          <div className="mt-6">
            <ForumField id={`${id}-title`} label="Título" error={errors.title}>
              {(describedBy) => (
                <Input
                  id={`${id}-title`}
                  name="title"
                  value={values.title}
                  onChange={(event) => setValue("title", event.target.value)}
                  maxLength={TITLE_MAX}
                  autoComplete="off"
                  placeholder="Resume tu pregunta o tu idea"
                  required
                  aria-describedby={describedBy}
                  aria-invalid={errors.title ? true : undefined}
                  className="h-auto rounded-none border-0 border-b-3 bg-transparent px-0 py-2 text-[clamp(1.5rem,3.2vw,2.75rem)] leading-tight font-extrabold tracking-[-0.03em]"
                />
              )}
            </ForumField>
          </div>
        </div>
      </div>

      <div className={`${FORUM_WRAP} grid gap-6 pt-[clamp(1.75rem,3vw,2.75rem)]`}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-[clamp(1.5rem,3vw,3rem)] gap-y-6 lg:grid-cols-2">
          <ForumField
            id={`${id}-body`}
            label="Cuenta los detalles"
            hint="Puedes dar formato con los botones o con Markdown."
            error={errors.body}
          >
            {(describedBy) => (
              <MarkdownEditor
                id={`${id}-body`}
                name="body"
                value={values.body}
                onChange={(value) => setValue("body", value)}
                rows={12}
                maxLength={BODY_MAX}
                placeholder="Qué intentaste, qué esperabas, qué te falta."
                required
                aria-describedby={describedBy}
                aria-invalid={errors.body ? true : undefined}
              />
            )}
          </ForumField>
          <section aria-labelledby={`${id}-preview`} className={cn("grid min-w-0 content-start gap-1.5", !values.body.trim() && "max-lg:hidden")}>
            <h2 id={`${id}-preview`} className="text-[1.0625rem] leading-[1.3] font-[650]">
              Vista previa
            </h2>
            <div className="min-h-32 bg-quiet p-5 text-[1.0625rem]">
              {values.body.trim() ? <MarkdownBody source={values.body} /> : <p className="text-muted-foreground">Aquí verás cómo se lee tu texto mientras escribes.</p>}
            </div>
          </section>
        </div>

        <SubmitError result={state} returnTo={`/foro/c/${encodeURIComponent(categorySlug)}/nuevo`} />

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button asChild variant="quiet" className="min-h-13">
            <Link href={feedHref({ category: categorySlug })}>Cancelar</Link>
          </Button>
          <Button type="submit" busy={pending || published} aria-disabled={pending || published || undefined} className="min-h-13 px-7 text-lg max-sm:flex-1">
            {pending || published ? "Publicando…" : "Publicar"}
          </Button>
        </div>
      </div>
    </form>
  );
}
