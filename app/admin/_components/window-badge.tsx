import type { WindowBadge as WindowBadgeData } from "@/interface/admin/publication-window-badge";
import { cn } from "@/lib/utils";

/** "Programado" / "Vencido" next to a published item that is not on the public site right now, with the when as text. */
export function WindowBadge({ badge, className }: { badge: WindowBadgeData | null; className?: string }) {
  if (!badge) return null;

  return (
    <span className={cn("mt-1 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5", className)}>
      <span className="ad-chip" data-tone={badge.label === "Programado" ? "warn" : "danger"}>
        {badge.label}
      </span>
      <span className="text-[0.9375rem] text-muted-foreground">{badge.detail}</span>
    </span>
  );
}
