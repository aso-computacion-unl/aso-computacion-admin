import type { ReactNode } from "react";

interface ThreadListEmptyProps {
  title: string;
  /** Why it is empty, in a line. */
  children: ReactNode;
  /** The way out, when there is one; an empty search has several. */
  action?: ReactNode;
}

/** An empty list: the real reason, large, and the way out. Asking stays at the top of the page, or in the bottom bar of a phone. */
export function ThreadListEmpty({ title, children, action }: ThreadListEmptyProps) {
  return (
    <div data-slot="list-empty" className="grid gap-3 bg-pale max-md:mt-4 px-[clamp(1.25rem,3.4vw,3rem)] py-[clamp(1.75rem,3.4vw,3rem)]">
      <h2 className="max-w-[24ch] text-[clamp(1.75rem,3.6vw,3.25rem)] leading-[1.05] font-extrabold tracking-[-0.035em] wrap-anywhere">{title}</h2>
      <p className="max-w-[56ch] text-lg leading-snug">{children}</p>
      {action ? <div className="mt-2 flex flex-wrap gap-3">{action}</div> : null}
    </div>
  );
}
