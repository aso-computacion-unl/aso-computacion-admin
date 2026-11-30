import type { ReactNode } from "react";

/** The la directiva, and over it the create or edit form when it is opened from there (`@modal`, a `FormModal`). */
export default function BoardLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
