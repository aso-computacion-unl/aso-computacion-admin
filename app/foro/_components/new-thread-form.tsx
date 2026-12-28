"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { feedHref, newThreadHref } from "@/interface/forum/forum-links";
import { createForumThread } from "@/interface/forum/forum-posting";

import { ForumField, SubmitError } from "./form-feedback";
import { threadDraftKey } from "./forum-drafts";
import { MarkdownEditor } from "./markdown-editor";
import { SimilarThreads } from "./similar-threads";
import { useForumForm } from "./use-forum-form";

const TITLE_MAX = 120;
const BODY_MAX = 10000;

interface NewThreadFormProps {
  categories: { slug: string; name: string }[];
  /** The category of the address, chosen until another one is. */
  categorySlug: string;
  /** What was typed to search, as a start for the title. A draft kept from before wins over it. */
  initialTitle?: string;
  /** Owns the draft kept while writing. */
  memberId: string;
}

/** The composer of a new question: where it goes, its title, the questions that look like it and its text. */
export function NewThreadForm({ categories, categorySlug, initialTitle = "", memberId }: NewThreadFormProps) {
  const router = useRouter();
  const id = useId();
  // The category is one of the values so the draft keeps it too; blank is the one of the address, so a form left blank keeps no draft.
  const { values, setValue, handleSubmit, state, pending, errors } = useForumForm(
    (previous, formData) => {
      const chosen = String(formData.get("category") ?? "") || categorySlug;

      // Not a field of the question: the action takes it apart and refuses any field it does not know.
      formData.delete("category");

      return createForumThread(chosen, previous, formData);
    },
    { category: "", title: initialTitle, body: "" },
    { key: threadDraftKey(categorySlug), memberId },
  );
  const category = values.category || categorySlug;
  const published = state?.success === true;

  useEffect(() => {
    if (state?.success && state.id) router.push(`/foro/hilo/${state.id}`);
  }, [state, router]);

  return (
    <form onSubmit={handleSubmit} noValidate className="fo-sheet fo-form">
      <fieldset className="min-w-0">
        <legend className="sr-only">Categoría</legend>
        <div className="fo-tabs">
          {categories.map(({ slug, name }) => (
            <label key={slug} className="fo-tab">
              <input type="radio" name="category" value={slug} checked={slug === category} onChange={() => setValue("category", slug === categorySlug ? "" : slug)} className="sr-only" />
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <ForumField id={`${id}-title`} label="Título" error={errors.title}>
        {(describedBy) => (
          <Input
            id={`${id}-title`}
            name="title"
            value={values.title}
            onChange={(event) => setValue("title", event.target.value)}
            maxLength={TITLE_MAX}
            autoComplete="off"
            required
            aria-describedby={describedBy}
            aria-invalid={errors.title ? true : undefined}
          />
        )}
      </ForumField>
      <SimilarThreads title={values.title} />

      <ForumField id={`${id}-body`} label="Detalles" error={errors.body}>
        {(describedBy) => (
          <MarkdownEditor
            id={`${id}-body`}
            name="body"
            value={values.body}
            onChange={(value) => setValue("body", value)}
            rows={8}
            maxLength={BODY_MAX}
            required
            aria-describedby={describedBy}
            aria-invalid={errors.body ? true : undefined}
          />
        )}
      </ForumField>

      <SubmitError result={state} returnTo={newThreadHref(categorySlug)} />

      <div className="fo-actions">
        <Button type="submit" busy={pending || published} aria-disabled={pending || published || undefined}>
          {pending || published ? "Publicando…" : "Publicar"}
        </Button>
        <Button asChild variant="line">
          <Link href={feedHref({ category: categorySlug })}>Cancelar</Link>
        </Button>
      </div>
    </form>
  );
}
