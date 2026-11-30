import type { ReactNode } from "react";

/** The el panel de inscripciones, and over it the create or edit form when it is opened from there (`@modal`, a `FormModal`). */
export default function RegistrationsLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
