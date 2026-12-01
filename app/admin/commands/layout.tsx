import type { ReactNode } from "react";

/** The comandos, and over it the create or edit form when it is opened from there (`@modal`, a `FormModal`). */
export default function CommandsLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
