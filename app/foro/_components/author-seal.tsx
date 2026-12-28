import { initialsOf } from "@/interface/forum/forum-display";

/** The round mark of an author, their initials. Decorative: the name is always written next to it. */
export function AuthorSeal({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="fo-avatar">
      {initialsOf(name)}
    </span>
  );
}
