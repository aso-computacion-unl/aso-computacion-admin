import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { ForumActionResult } from "@/interface/forum/forum-action-result";
import { forumSignInHref } from "@/interface/forum/forum-return-path";

interface ForumFieldProps {
  id: string;
  label: string;
  /** The placeholder already says it to who sees the field. */
  labelHidden?: boolean;
  hint?: string;
  error?: string;
  children: (describedBy: string | undefined) => ReactNode;
}

/** A labelled control with its hint and error wired together, so a screen reader reads them as one field. */
export function ForumField({ id, label, labelHidden = false, hint, error, children }: ForumFieldProps) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <div className="fo-field">
      <Label htmlFor={id} className={cn("text-base font-semibold", labelHidden && "sr-only")}>
        {label}
      </Label>
      {children(describedBy)}
      {hint ? (
        <small id={`${id}-hint`} className="fo-small">
          {hint}
        </small>
      ) : null}
      {error ? (
        <small id={`${id}-error`} role="alert" className="flex items-start gap-1.5 text-[0.9375rem] leading-[1.35] font-semibold text-danger">
          <Icon name="alert" className="mt-0.5 size-4" />
          {error}
        </small>
      ) : null}
    </div>
  );
}

/**
 * The outcome of a refused submit that belongs to no field: the server's message and a way out. When the
 * session is gone the way out is the sign-in, which brings the member back to `returnTo` (the form's own
 * page, where the draft is waiting); otherwise it is the way back to the forum.
 */
export function SubmitError({ result, returnTo }: { result: ForumActionResult | null; returnTo?: string }) {
  const message = result?.error ?? result?.fieldErrors?.form;

  if (!message) return null;

  return (
    <div role="alert" className="flex gap-2.5 rounded-control bg-danger-soft px-4.5 py-3 text-base">
      <Icon name="alert" className="mt-1 size-4.5 shrink-0 text-danger" />
      <div className="grid gap-0.5">
        <p>{message}</p>
        {result?.sessionExpired && returnTo ? <p>Lo que escribiste se conserva: al volver lo encontrarás aquí.</p> : null}
        {result?.error ? (
          <Link href={result.sessionExpired ? forumSignInHref(returnTo) : "/foro"} className="fo-link">
            {result.sessionExpired ? "Iniciar sesión" : "Volver al foro"}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
