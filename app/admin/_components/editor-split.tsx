import { useId, type FormEvent, type PropsWithChildren, type ReactNode, type RefObject } from "react";

import { ActionBar } from "./form-parts";
import { SectionTitle } from "./section-title";

/**
 * Spans of an editor group's 12-column grid by kind of data: a short text 6, a long text the full row. The grid
 * starts once the group is 36rem wide, so a one-column editor (a form modal on a tablet) also gets its 6 + 6 rows.
 */
export const SPAN = { text: "@xl:col-span-6", row: "@xl:col-span-12" } as const;

/** One group of an editor: its heading, a line of what it is for when the heading does not say it, and its fields on the 12-column grid. */
export function EditorGroup({ title, purpose, children }: { title: string; purpose?: string; children: ReactNode }) {
  const id = useId();

  return (
    <section aria-labelledby={id} className="@container min-w-0">
      <div className="mb-4 grid gap-1">
        <SectionTitle id={id}>{title}</SectionTitle>
        {purpose ? <p className="text-[0.9375rem] text-muted-foreground">{purpose}</p> : null}
      </div>
      <div className="grid gap-5 @xl:grid-cols-12 @xl:gap-x-4">{children}</div>
    </section>
  );
}

/**
 * How the item will look, small, updated while it is typed. Its name must not carry the text of a field's label, so
 * `getByLabel` and voice control keep one control per label.
 */
export function CardPreview({ label, section, children }: { label: string; section: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="grid gap-1 rounded-[1.25rem] bg-pale p-4.5">
      <span className="text-[0.9375rem] text-muted-foreground">{section}</span>
      {children}
    </div>
  );
}

interface EditorSplitProps {
  formRef: RefObject<HTMLFormElement | null>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** The content zone: what the public reads, in groups, and the editor's «Más opciones». */
  children: ReactNode;
  /** The compact card of how the item will look on the site. */
  preview: ReactNode;
  /** The publish switch(es): in the panel on lg+, a compact row under the page title on a phone. */
  state: ReactNode;
  /** «Programar publicación y retiro», when the item has a publish window. */
  schedule?: ReactNode;
  /** A short note at the foot of the panel (what comes after creating it). */
  note?: ReactNode;
  /** The save feedback of the action bar. */
  status: ReactNode;
  /** The one primary button. */
  submit: ReactNode;
  /** The publish preview dialog, while it is open. */
  dialog?: ReactNode;
}

/**
 * The two zones of an editor with a publish state: what the public reads on the left, and in a panel on the
 * right that stays in view, what decides the publication (preview, state, schedule and the one primary button). On a
 * phone every side wrapper dissolves (`contents`): the state row moves up under the page title, the rest is a card
 * after the content, and the save bar sticks along the whole form. One control per field, only its place changes.
 *
 * The side column never grows past the screen: a taller one (an open schedule on a short screen) scrolls by itself, and
 * the save bar, sticky at its foot, stays in view. On a phone the `order`s keep state, content, the page's blocks
 * (`EditorColumns`), the panel, then the save bar.
 */
export function EditorSplit({ formRef, onSubmit, children, preview, state, schedule, note, status, submit, dialog }: EditorSplitProps) {
  const headingId = useId();

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="ad-form">
      <div className="ad-stack">{children}</div>

      <div data-slot="publish-side" className="contents lg:sticky lg:top-5 lg:block lg:max-h-[calc(100dvh-2.5rem)] lg:rounded-card lg:overflow-y-auto">
        <div className="contents @container lg:grid lg:gap-4 lg:rounded-t-card lg:bg-paper lg:p-6 lg:pb-3">
          <section aria-labelledby={headingId} className="ad-sheet @container grid gap-4 max-lg:order-2 lg:contents">
            <SectionTitle id={headingId} className="lg:order-1">
              Publicación
            </SectionTitle>
            <div className="min-w-0 lg:order-1">{preview}</div>
            {schedule ? <div className="min-w-0 lg:order-3">{schedule}</div> : null}
            {note ? <p className="text-[0.9375rem] text-muted-foreground lg:order-3">{note}</p> : null}
          </section>
          {/* Two switches share the row from sm up to lg, where the panel stacks them. */}
          <div
            data-slot="publish-state"
            className="order-first grid rounded-card bg-paper px-4.5 py-1.5 sm:auto-cols-fr sm:grid-flow-col sm:gap-x-4 md:px-6 lg:order-2 lg:grid-flow-row lg:rounded-none lg:bg-transparent lg:p-0"
          >
            {state}
          </div>
        </div>
        <ActionBar className="mx-0 mt-0 rounded-card max-lg:order-4 md:mx-0 lg:mb-0 lg:grid-cols-1 lg:gap-3 lg:rounded-t-none" status={status}>
          {submit}
        </ActionBar>
      </div>
      {dialog}
    </form>
  );
}

/**
 * Page-owned columns for an edit page whose content column also holds blocks with forms of their own (the event's
 * Fotos, the news cover): forms never nest, so they go here, beside the editor's form and not inside it. The form
 * dissolves (`contents`) into this grid; the side column spans both rows so it sticks along the whole page, and on a
 * phone these blocks follow the content (order 1), before the publish panel and the save bar.
 */
export function EditorColumns({ id, content, children }: PropsWithChildren<{ id?: string; content: ReactNode }>) {
  return (
    <div id={id} className="ad-form scroll-mt-18 lg:scroll-mt-5 [&>form]:contents lg:[&_[data-slot=publish-side]]:row-span-2">
      {children}
      <div className="ad-stack max-lg:order-1">{content}</div>
    </div>
  );
}
