import { Icon } from "@/components/icons";

/** How a question is going, in a word with its icon: resolved, closed by the moderation, both, or nothing to say. */
export function ThreadStatus({ solved, locked }: { solved: boolean; locked: boolean }) {
  return (
    <>
      {solved ? (
        <span className="fo-chip is-solved">
          <Icon name="check" className="size-4" />
          Resuelta
        </span>
      ) : null}
      {locked ? (
        <span className="fo-chip">
          <Icon name="lock" className="size-4" />
          Cerrada
        </span>
      ) : null}
    </>
  );
}
