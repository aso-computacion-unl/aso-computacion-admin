import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { cn } from "@/lib/utils";

/** The error of a sign-in, in the admin and in the forum: said once, in a red-tinted box with the icon, never by colour alone. */
export function AuthAlert({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cn("flex items-start gap-2.5 border-2 border-danger bg-danger-soft px-3.5 py-3 text-base leading-snug", className)}>
      <Icon name="alert" className="mt-0.5 size-[1.125rem] shrink-0 text-danger" />
      <div className="grid gap-1.5">{children}</div>
    </div>
  );
}
