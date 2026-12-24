/** The category of a thread row on a list that mixes them: the landing's square mono label, in ink like every category. */
export function CategoryChip({ category }: { category: { name: string } }) {
  return (
    <span data-slot="category-tag" className="inline-flex items-center border border-border px-2 py-1.25 font-mono text-xs leading-none tracking-[0.1em] whitespace-nowrap text-mist uppercase">
      {category.name}
    </span>
  );
}
