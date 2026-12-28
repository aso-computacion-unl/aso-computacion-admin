import type { ReactNode } from "react";

import { CategoryNav } from "./category-nav";

interface ForumFrameProps {
  /** The categories, and where in them the page is. */
  nav: Parameters<typeof CategoryNav>[0];
  children: ReactNode;
  /** More to read. Without it, what is being read takes its room. */
  side?: ReactNode;
}

/** A member's page: the categories, what is being read and more to read, side by side while there is room. */
export function ForumFrame({ nav, children, side }: ForumFrameProps) {
  return (
    <div className="fo-frame">
      <CategoryNav {...nav} />
      <div className="fo-col">{children}</div>
      {side ? <aside className="fo-side">{side}</aside> : null}
    </div>
  );
}
