import { NewThreadMenu } from "./new-thread-menu";

interface StartThreadRowProps {
  categories: { slug: string; name: string }[];
  /** The category the list is narrowed to: the thread goes there with no question asked. */
  currentSlug?: string;
  /** A phone already floats «Nuevo hilo» over this list: the row keeps its words and leaves out a second button. */
  docked?: boolean;
}

/**
 * The end of a thread list (S12): the way to add one more, as the list's last ruled row with a dashed square where a
 * thread's glyph would be. It sits outside the list itself, so the category panel of the button is not clipped.
 */
export function StartThreadRow({ categories, currentSlug, docked = false }: StartThreadRowProps) {
  return (
    <div data-slot="list-end" className="relative grid gap-3.5 border-b border-border py-6.5 md:flex md:flex-wrap md:items-center md:justify-between md:gap-x-6 md:pl-10.5">
      <span aria-hidden="true" className="absolute top-[calc(50%-0.4375rem)] left-1.25 hidden size-3.5 border-2 border-dashed border-foreground md:block" />
      <div className="min-w-0">
        <p className="font-semibold text-foreground">¿No encuentra su duda?</p>
        <p className="text-mist">Abra un hilo y otros estudiantes le responderán.</p>
      </div>
      <div className={docked ? "forum-wide-only" : undefined}>
        <NewThreadMenu categories={categories} currentSlug={currentSlug} variant="line" />
      </div>
    </div>
  );
}
