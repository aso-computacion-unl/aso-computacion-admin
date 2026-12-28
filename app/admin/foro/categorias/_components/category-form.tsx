"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FORUM_CATEGORY_DESCRIPTION_MAX_LENGTH, FORUM_CATEGORY_NAME_MAX_LENGTH } from "@/domain/forum";
import { FORUM_CATEGORY_FIELD_MESSAGES } from "@/interface/admin/field-messages";
import { createForumCategory, updateForumCategory } from "@/interface/admin/forum/actions";

import { useIsFormModal } from "../../../_components/form-modal";
import { ActionBar, Field, FormFeedback } from "../../../_components/form-parts";
import { MoreOptions } from "../../../_components/more-options";
import { useToast } from "../../../_components/toast";
import { useControlledForm } from "../../../_components/use-controlled-form";

const CATEGORIES_PATH = "/admin/foro/categorias";

/** The fixed part of a category's public address, shown inside the slug field. */
const ADDRESS_PREFIX = "/foro?categoria=";

export interface CategoryFormValues {
  name: string;
  description: string;
  slug: string;
}

const EMPTY_VALUES: CategoryFormValues = { name: "", description: "", slug: "" };

type CategoryFormProps = { mode: "create" } | { mode: "edit"; id: string; initialValues: CategoryFormValues };

/** The name and what goes in the category; its address, which rarely changes, is folded. */
export function CategoryForm(props: CategoryFormProps) {
  const router = useRouter();
  const { notify } = useToast();
  const inModal = useIsFormModal();
  const editing = props.mode === "edit";
  const action = props.mode === "edit" ? updateForumCategory.bind(null, props.id) : createForumCategory;
  const { values, bind, handleSubmit, state, isPending, errors, formRef } = useControlledForm(action, props.mode === "edit" ? props.initialValues : EMPTY_VALUES, {
    fieldMessages: FORUM_CATEGORY_FIELD_MESSAGES,
  });
  const created = !editing && state?.success === true;

  // A new category has nothing left to edit: confirm it and go back to the list, where it now shows. The modal goes back by itself.
  useEffect(() => {
    if (!created) return;

    notify("Categoría creada.");
    if (!inModal) router.push(CATEGORIES_PATH);
  }, [created, inModal, notify, router]);

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="ad-sheet @container grid gap-5">
      <Field label="Nombre" error={errors.name}>
        {(control) => <Input {...control} {...bind("name")} required maxLength={FORUM_CATEGORY_NAME_MAX_LENGTH} />}
      </Field>
      <Field
        label="Descripción (opcional)"
        count={{ length: values.description.length, max: FORUM_CATEGORY_DESCRIPTION_MAX_LENGTH }}
        hint={editing ? "Si la dejas vacía, se conserva la actual." : "Los estudiantes la ven junto al nombre."}
        error={errors.description}
      >
        {(control) => <Textarea {...control} {...bind("description")} rows={3} maxLength={FORUM_CATEGORY_DESCRIPTION_MAX_LENGTH} />}
      </Field>
      <MoreOptions invalid={Boolean(errors.slug)} className="@xl:grid-cols-1">
        <Field
          label="Dirección (opcional)"
          hint={editing ? "Minúsculas, números y guiones. Si la cambias, los enlaces anteriores dejan de servir." : "Minúsculas, números y guiones. Si la dejas vacía, sale del nombre."}
          error={errors.slug}
        >
          {(control) => (
            // The fixed prefix sits inside the field, so it reads which part is edited; the slug starts 16ch in (mono).
            <div className="relative font-mono text-[0.9375rem]">
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">
                {ADDRESS_PREFIX}
              </span>
              <Input {...control} {...bind("slug")} autoCapitalize="off" autoComplete="off" spellCheck={false} className="pl-[calc(0.75rem+16ch)]" />
            </div>
          )}
        </Field>
      </MoreOptions>
      {/* A new category gets its own "Categoría creada." toast above. */}
      <ActionBar className="mt-0" status={<FormFeedback state={state} toast={editing} />}>
        <Button type="submit" busy={isPending} aria-disabled={isPending || undefined}>
          {isPending ? "Guardando…" : editing ? "Guardar cambios" : "Guardar"}
        </Button>
      </ActionBar>
    </form>
  );
}
