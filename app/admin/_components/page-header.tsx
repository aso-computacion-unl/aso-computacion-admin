import type { ReactNode } from "react";

import { GuardedBackLink } from "./form-parts";

interface PageHeaderProps {
  title: string;
  /** One line under the title: the state of a record, or how many there are. */
  status?: ReactNode;
  /** One prose line, two at most, only when the title does not say it. */
  description?: ReactNode;
  /** The page's primary action. It sits top right and drops under the text on a phone. */
  action?: ReactNode;
  back?: { href: string; label: string };
}

/** The head of every admin page: the same order and the same slots, so the title and the action never move between screens. */
export function PageHeader({ title, status, description, action, back }: PageHeaderProps) {
  return (
    <header data-slot="page-header" className="grid min-h-12 items-center gap-x-8 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
      {back ? (
        <div className="-mb-2 md:col-span-2">
          <GuardedBackLink href={back.href}>{back.label}</GuardedBackLink>
        </div>
      ) : null}
      <div className="min-w-0">
        <h1 className="font-display text-[clamp(1.75rem,2.3vw,2.5rem)] leading-[1.1] text-balance wrap-anywhere">{title}</h1>
        {status ? <p className="mt-1.5 wrap-anywhere text-muted-foreground">{status}</p> : null}
        {description ? <p className="mt-2 max-w-3xl text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="flex flex-wrap gap-3 max-sm:[&>*]:w-full">{action}</div> : null}
    </header>
  );
}

/** The state of an edit page's record, under its name. `gender` agrees the participle: a news item is `Publicada`, an event `Publicado`. */
export function recordStatus(isPublished: boolean, gender: "m" | "f"): string {
  if (!isPublished) return "Borrador";

  return gender === "f" ? "Publicada" : "Publicado";
}
