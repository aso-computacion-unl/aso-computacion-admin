import type { ReactNode } from "react";

interface ThreadListEmptyProps {
  title: string;
  /** Why it is empty, in a line. */
  children: ReactNode;
  /** The way out, when there is one; an empty search has several. */
  action?: ReactNode;
}

/**
 * An empty thread list (S12, artboard «categoría vacía»): the count as a big light «0», the real reason, and the
 * way out. Starting a thread stays at the top of the page, or in the bottom bar of a phone.
 */
export function ThreadListEmpty({ title, children, action }: ThreadListEmptyProps) {
  return (
    <div data-slot="list-empty" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-[clamp(1.5rem,3vw,3rem)] gap-y-2 border-b border-border py-[clamp(2.25rem,4vw,3.5rem)]">
      <p aria-hidden="true" className="row-span-2 font-mono text-[clamp(5.5rem,12vw,11.5rem)] leading-[0.8] font-extralight tracking-[-0.08em]">
        0
      </p>
      <div className="min-w-0">
        <h2 className="font-display text-[clamp(1.5rem,2.6vw,2.5rem)] leading-[1.05] font-[780] font-stretch-[115%] tracking-[-0.035em] wrap-anywhere">{title}</h2>
        <p className="mt-2.5 text-[clamp(1.0625rem,1.4vw,1.1875rem)] text-mist">{children}</p>
      </div>
      {action ? <div className="col-start-2 mt-2 flex flex-wrap gap-3">{action}</div> : null}
    </div>
  );
}
