import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";

interface NotFoundStateProps {
  title: string;
  /** The one sentence that says why: what is gone and what the visitor can do about it. */
  children: ReactNode;
  /** The single way back, inside the same product. */
  href: string;
  actionLabel: string;
}

/**
 * The 404 of every product (admin, forum, the root fallback). It carries no chrome of its own: each
 * product renders it inside its own shell, so only the words and the way back differ.
 */
export function NotFoundState({ title, children, href, actionLabel }: NotFoundStateProps) {
  return (
    <section data-slot="not-found-state" className="mx-auto grid max-w-xl justify-items-center gap-4 py-10 text-center md:py-16">
      <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-wash text-blue-deep">
        <Icon name="search" className="size-6" />
      </span>
      <h1 className="font-display text-[2rem] leading-[1.1] text-balance">{title}</h1>
      <p className="max-w-prose text-muted-foreground">{children}</p>
      <Button asChild variant="line">
        <Link href={href}>{actionLabel}</Link>
      </Button>
    </section>
  );
}
