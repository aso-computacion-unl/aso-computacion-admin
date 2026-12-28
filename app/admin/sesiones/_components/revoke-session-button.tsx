"use client";

import { revokeSession } from "@/interface/admin/sessions/actions";

import { DeleteButton } from "../../_components/row-actions";

interface RevokeSessionButtonProps {
  sessionId: string;
  /** Names the session for assistive tech, e.g. "Chrome en Linux". */
  label: string;
  isCurrent: boolean;
}

export function RevokeSessionButton({ sessionId, label, isCurrent }: RevokeSessionButtonProps) {
  return (
    <DeleteButton
      icon="out"
      label={label}
      warning={isCurrent ? "Es la sesión de este navegador: tendrás que volver a entrar." : "Ese dispositivo tendrá que volver a entrar."}
      note=""
      triggerLabel="Cerrar sesión"
      confirmLabel="Sí, cerrar la sesión"
      successMessage="Sesión cerrada."
      compactOnMobile={false}
      action={() => revokeSession(sessionId)}
    />
  );
}
