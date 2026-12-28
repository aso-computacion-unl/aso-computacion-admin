import type { ReactNode } from "react";

/** The categories, and over them the create or edit form when it is opened from there (`@modal`, a `FormModal`). */
export default function ForumCategoriesLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
