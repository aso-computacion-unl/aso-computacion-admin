"use client";

import { Button } from "@/components/ui/button";
import { setForumMemberSuspended } from "@/interface/admin/forum/moderation-actions";

import { FieldError } from "../../../_components/form-parts";
import { useModeration } from "../../_components/use-moderation";

/** «Reactivar» for a suspended member: the report card's own action, so the rules, the audit entry and the words are the same. */
export function ReactivateButton({ memberId, name }: { memberId: string; name: string }) {
  const { pending, error, step } = useModeration();

  return (
    <>
      <Button variant="line" size="sm" className="px-3.5" busy={pending} aria-disabled={pending || undefined} onClick={() => step(() => setForumMemberSuspended(memberId, false), () => ({ text: `${name} puede entrar otra vez` }))}>
        <span>
          Reactivar<span className="sr-only"> a {name}</span>
        </span>
      </Button>
      {error ? <FieldError>{error}</FieldError> : null}
    </>
  );
}
