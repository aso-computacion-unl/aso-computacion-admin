import type { ReactNode } from "react";

/** The pilares, and over it the create or edit form when it is opened from there (`@modal`, a `FormModal`). */
export default function PillarsLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
