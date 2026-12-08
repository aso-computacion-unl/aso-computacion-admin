import { Icon } from "@/components/icons";
import type { ThreadStatus } from "@/interface/forum/forum-display";

const LABEL = { open: "Abierto", solved: "Resuelto", locked: "Cerrado" } as const;

/**
 * The state glyph of a thread, a shape and a hidden word, never colour alone: open is a hollow ink ring, solved a sky
 * square framed in ink, closed by the moderation a lock.
 */
export function ThreadStatusIcon({ status }: { status: ThreadStatus }) {
  return (
    <span className="inline-grid size-6 place-items-center [grid-area:s]">
      {status === "open" ? <i aria-hidden="true" className="block size-3.5 rounded-full border-2 border-foreground" /> : null}
      {status === "solved" ? <i aria-hidden="true" className="block size-3.5 border-2 border-foreground bg-sky" /> : null}
      {status === "locked" ? <Icon name="lock" className="size-4.5" /> : null}
      <span className="sr-only">{LABEL[status]}</span>
    </span>
  );
}
