"use client";

import { deleteEventRegistration } from "@/interface/admin/event-registrations/actions";

import { DeleteButton } from "../../_components/row-actions";

/** Deleting a registration is permanent and ADMIN only: it frees the seat and cannot be undone. */
export function RegistrationDeleteButton({ eventId, registrationId, name }: { eventId: string; registrationId: string; name: string }) {
  return (
    <DeleteButton
      label={`inscripción de ${name}`}
      triggerLabel="Quitar"
      iconOnly
      confirmLabel="Sí, quitar"
      warning={`Se borrarán los datos de ${name} y se liberará su cupo.`}
      note="Esto no se puede deshacer."
      successMessage="Ya no está en la lista. Su cupo quedó libre."
      action={() => deleteEventRegistration(eventId, registrationId)}
    />
  );
}
