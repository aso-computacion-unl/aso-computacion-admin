import { NewThreadMenu } from "./new-thread-menu";

interface StartThreadRowProps {
  categories: { slug: string; name: string }[];
  /** The category the list is narrowed to: the question goes there with nothing else asked. */
  currentSlug?: string;
}

/**
 * The end of a list: the way to add one more. It sits outside the list itself, so the category panel of the button is
 * not clipped. On a phone it keeps only its words: «Preguntar» is in the bottom bar.
 */
export function StartThreadRow({ categories, currentSlug }: StartThreadRowProps) {
  return (
    <div data-slot="list-end" className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-8">
      <div className="min-w-0">
        <p className="text-xl leading-snug font-extrabold tracking-[-0.015em]">¿No encuentras lo tuyo?</p>
        <p className="text-muted-foreground">Escríbelo y otros estudiantes lo verán aquí.</p>
      </div>
      <div className="forum-wide-only">
        <NewThreadMenu categories={categories} currentSlug={currentSlug} variant="line" />
      </div>
    </div>
  );
}
