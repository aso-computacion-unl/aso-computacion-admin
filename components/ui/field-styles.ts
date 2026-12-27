/**
 * Shared look of every text control: paper, 4px corners and a 2px outline in the 3:1 `input` role. Focus paints the
 * outline and a ring in `ring`; an invalid control turns it `danger`, and always carries `aria-invalid` and a message
 * with an icon under it, so the state never rests on colour alone.
 */
export const fieldClasses = [
  "block w-full min-h-11 rounded border-2 border-input bg-field px-3 py-2 text-foreground",
  "placeholder:text-muted-foreground",
  "transition-colors duration-150 ease-out",
  "hover:border-foreground",
  "focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
  "disabled:cursor-not-allowed disabled:opacity-55",
  "aria-[invalid=true]:border-danger",
].join(" ");
