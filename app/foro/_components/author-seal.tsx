import { initialsOf } from "@/interface/forum/forum-display";

/** The author's initials beside their name, as in the account menu. Decorative: the name is always written next to it. */
export function AuthorSeal({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-pale text-[0.9375rem] font-bold text-ink">
      {initialsOf(name)}
    </span>
  );
}
