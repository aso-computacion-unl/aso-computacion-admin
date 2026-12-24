"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { editForumReply, editForumThread } from "@/interface/forum/forum-posting";

import { ForumField, SubmitError } from "./form-feedback";
import { clearDraft, editDraftKey, readDraft } from "./forum-drafts";
import { MarkdownEditor } from "./markdown-editor";
import { useForumForm } from "./use-forum-form";

const TITLE_MAX = 120;
const THREAD_BODY_MAX = 10000;
const REPLY_BODY_MAX = 5000;

/** The post being edited, as it is shown now. `threadId` is where a session that ended sends the member back. */
export type EditTarget = { kind: "thread"; id: string; threadId: string; title: string; body: string } | { kind: "reply"; id: string; threadId: string; body: string };

/**
 * «Editar» under the viewer's own post (D2). It opens the post's text in place; saving refreshes the thread, which
 * then shows the new text marked "editado". The server decides who may edit: this is only offered, never trusted.
 * `memberId` owns the draft kept while writing: an edit cut short by an ended session or a reload opens again with it.
 */
export function EditPost({ target, memberId }: { target: EditTarget; memberId: string }) {
  const [open, setOpen] = useState(false);
  const closed = useRef(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage can only be read once the page is hydrated
    if (readDraft(editDraftKey(target.kind, target.id), editFields(target), memberId)) setOpen(true);
  }, [target, memberId]);

  if (!open) {
    return (
      <Button
        variant="quiet"
        size="sm"
        // Closing the form removes the focused button: the focus comes back here instead of the top of the page.
        ref={(element) => {
          if (element && closed.current) {
            closed.current = false;
            element.focus();
          }
        }}
        onClick={() => setOpen(true)}
      >
        <Icon name="edit" className="size-4" />
        Editar
      </Button>
    );
  }

  return (
    <EditForm
      target={target}
      memberId={memberId}
      onClose={() => {
        closed.current = true;
        setOpen(false);
      }}
    />
  );
}

const editFields = (target: EditTarget) => (target.kind === "thread" ? ["title", "body"] : ["body"]);

// Mounted per opening, so a cancelled edit is dropped and the next opening starts from the post again.
function EditForm({ target, memberId, onClose }: { target: EditTarget; memberId: string; onClose: () => void }) {
  const router = useRouter();
  const id = useId();
  const draftKey = editDraftKey(target.kind, target.id);
  const [confirming, setConfirming] = useState(false);
  const { values, setValue, handleSubmit, state, pending, errors } = useForumForm(
    (previous, formData) => (target.kind === "thread" ? editForumThread(target.id, previous, formData) : editForumReply(target.id, previous, formData)),
    target.kind === "thread" ? { title: target.title, body: target.body } : { body: target.body },
    { key: draftKey, memberId },
  );
  const changed = values.body !== target.body || (target.kind === "thread" && values.title !== target.title);

  function discard() {
    clearDraft(draftKey);
    onClose();
  }

  useEffect(() => {
    if (state?.success) {
      router.refresh();
      onClose();
    }
    // `state` is a new object per submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form onSubmit={handleSubmit} noValidate className="grid w-full gap-3 p-2">
      {target.kind === "thread" ? (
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
      ) : null}
      <ForumField id={`${id}-body`} label={target.kind === "thread" ? "Texto del hilo" : "Su respuesta"} error={errors.body}>
        {(describedBy) => (
          <MarkdownEditor
            id={`${id}-body`}
            name="body"
            value={values.body ?? ""}
            onChange={(value) => setValue("body", value)}
            rows={5}
            maxLength={target.kind === "thread" ? THREAD_BODY_MAX : REPLY_BODY_MAX}
            required
            aria-describedby={describedBy}
            aria-invalid={errors.body ? true : undefined}
          />
        )}
      </ForumField>
      <SubmitError result={state} returnTo={`/foro/hilo/${encodeURIComponent(target.threadId)}`} />
      {confirming ? (
        // Keyed: without it React reuses the other row's buttons and never applies `autoFocus`.
        <div key="discard" role="group" aria-labelledby={`${id}-discard`} className="flex flex-wrap items-center justify-end gap-2">
          <p id={`${id}-discard`} className="mr-auto text-sm font-semibold max-sm:w-full">
            ¿Descartar los cambios?
          </p>
          <Button
            type="button"
            variant="quiet"
            autoFocus
            onClick={() => {
              setConfirming(false);
              // This button goes away with the question: the focus returns to the text.
              document.getElementById(`${id}-body`)?.focus();
            }}
          >
            Seguir editando
          </Button>
          <Button type="button" variant="danger" onClick={discard}>
            Descartar
          </Button>
        </div>
      ) : (
        <div key="save" className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="quiet" onClick={() => (changed ? setConfirming(true) : discard())}>
            Cancelar
          </Button>
          <Button type="submit" busy={pending} aria-disabled={pending || undefined}>
            <Icon name="check" />
            {pending ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      )}
    </form>
  );
}
