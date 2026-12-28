import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

import { FormHead } from "./form-modal";
import { PageHeader } from "./page-header";

/**
 * A white sheet for a form or a block of controls. Never nested. It is a size container: the fields inside choose
 * their columns from the sheet's width (`@xl:`), not the screen's, because on a wide screen it shares the row.
 */
export function Panel({ className, children, ...props }: ComponentProps<"section">) {
  return (
    <section className={cn("ad-sheet @container", className)} {...props}>
      {children}
    </section>
  );
}

/** The frame of a form page: its head and its sheets, one gap between them, across the whole content area. */
export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div data-slot="page-frame" className="ad-page">
      {children}
    </div>
  );
}

interface FormLayoutProps {
  backHref: string;
  backLabel: string;
  title: string;
  /** The state of the record on an edit page; a create page has none. */
  status?: ReactNode;
  description?: ReactNode;
  /** An image, beside the form on lg+ and under it on a phone. Never a note: a note is the description. */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * The frame of every create/edit page: the head, then the form and, when there is one, its side column. Inside the form
 * modal (`FormModal`) the head is the dialog's title instead of the page header.
 */
export function FormLayout({ aside, children, backHref, backLabel, ...head }: FormLayoutProps) {
  return (
    <PageFrame>
      <FormHead page={<PageHeader back={{ href: backHref, label: backLabel }} {...head} />} {...head} />
      <div data-layout={aside ? "split" : "single"} className={aside ? "ad-form" : "ad-stack"}>
        <div data-slot="form-column" className="ad-stack">
          {children}
        </div>
        {aside ? (
          <div data-slot="form-aside" className="ad-stack">
            {aside}
          </div>
        ) : null}
      </div>
    </PageFrame>
  );
}
