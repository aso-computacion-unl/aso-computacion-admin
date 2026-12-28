import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/icons";

interface EmptyStateProps {
  /** The module's own icon: what is missing, at a glance. */
  icon: IconName;
  /** One short sentence: why nothing shows. */
  children: ReactNode;
  /** The one next step, when the head of the page does not offer it already. */
  action?: ReactNode;
}

/** What a page says when it has nothing to list: an icon, one sentence and the single next step. */
export function EmptyState({ icon, children, action }: EmptyStateProps) {
  return (
    <div role="status" data-slot="empty-state" className="grid w-full content-center justify-items-start gap-3 rounded-[1.25rem] bg-pale p-6 md:p-11 lg:min-h-[40svh]">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-2xl bg-wash text-link">
        <Icon name={icon} className="size-6" />
      </span>
      <p className="max-w-prose text-[1.3125rem] leading-snug font-semibold tracking-[-0.02em] text-foreground">{children}</p>
      {action}
    </div>
  );
}
