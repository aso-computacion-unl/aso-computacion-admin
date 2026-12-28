"use client";

import { revokeAdminInvite } from "@/interface/admin/users/actions";

import { DeleteButton } from "../../_components/row-actions";

export function RevokeInviteButton({ id, email }: { id: string; email: string }) {
  return (
    <DeleteButton
      label={`invitación de ${email}`}
      triggerLabel="Anular"
      compactOnMobile={false}
      triggerClassName="-ml-3"
      confirmLabel="Sí, anular"
      warning={`El enlace de ${email} dejará de funcionar.`}
      note="Puedes crear otra cuando quieras."
      successMessage="Invitación anulada."
      action={() => revokeAdminInvite(id)}
    />
  );
}
