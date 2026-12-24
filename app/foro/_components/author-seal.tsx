import { Icon, type IconName } from "@/components/icons";
import { initialsOf } from "@/interface/forum/forum-display";
import { cn } from "@/lib/utils";

/**
 * The square ink stamp beside a post: the author's initials, or an icon where there is no author to name (a hidden
 * reply, the reply box). `dashed` is the open frame of the reply box. Decorative: the name is always written next to it.
 */
export function AuthorSeal({ name, icon, dashed = false }: { name?: string; icon?: IconName; dashed?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-11 shrink-0 place-items-center font-mono text-sm font-semibold tracking-[0.04em]",
        dashed ? "border-2 border-dashed border-foreground text-foreground" : name ? "bg-action text-on-action" : "border border-border text-mist",
      )}
    >
      {name ? initialsOf(name) : icon ? <Icon name={icon} className="size-4.5" /> : null}
    </span>
  );
}
