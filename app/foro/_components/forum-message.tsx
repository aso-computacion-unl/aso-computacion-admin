import type { ReactNode } from "react";

interface ForumMessageProps {
  title: string;
  children: ReactNode;
  /** The ways on, the first one first. */
  actions?: ReactNode;
  /** A failure, which is announced when it replaces the page. */
  alert?: boolean;
  slot?: string;
}

/** A page with one thing to say, on sky: the suspension, a missing address, a failure, a forum with nothing in it yet. */
export function ForumMessage({ title, children, actions, alert = false, slot }: ForumMessageProps) {
  return (
    <section role={alert ? "alert" : undefined} data-slot={slot} className="fo-message">
      <div>
        <h1>{title}</h1>
        {children}
        {actions ? <div className="fo-actions mt-2.5">{actions}</div> : null}
      </div>
    </section>
  );
}
