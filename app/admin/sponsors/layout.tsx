import type { ReactNode } from "react";

/** The aliados, and over it the create or edit form when it is opened from there (`@modal`, a `FormModal`). */
export default function SponsorsLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
