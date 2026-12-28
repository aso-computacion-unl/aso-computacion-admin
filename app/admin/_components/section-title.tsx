import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

const VARIANTS = {
  /** A section of a page: a sheet, the gallery, a block of the home. */
  section: "text-[1.3125rem] leading-tight font-semibold tracking-[-0.02em]",
  /** A quiet group label over a list. */
  label: "font-semibold text-muted-foreground",
} as const;

interface SectionTitleProps extends ComponentProps<"h2"> {
  variant?: keyof typeof VARIANTS;
}

/** The one level-2 heading of the admin, so a section looks the same on every screen. */
export function SectionTitle({ variant = "section", className, children, ...props }: SectionTitleProps) {
  return (
    <h2 className={cn(VARIANTS[variant], className)} {...props}>
      {children}
    </h2>
  );
}
