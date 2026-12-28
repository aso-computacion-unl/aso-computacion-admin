import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode, type Ref } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";

import { BulkCheckbox } from "./bulk-selection";

export interface ListRowProps {
  /** The item's id: what a bulk selection names it by. */
  id: string;
  /** Names the row in links and buttons, e.g. the question, the person or the event. */
  label: string;
  /** The drag handle of a reorderable row. */
  handle?: ReactNode;
  /** What places the row at a glance: a photo, a date or its number in the list. */
  lead: ReactNode;
  /** What the row says: its title and one or two lines of detail under it. */
  children?: ReactNode;
  /** A figure of the row, between the text and its state (the seats of an activity). */
  aside?: ReactNode;
  toggle: ReactNode;
  /** Absent while the list is searched: moving a row past neighbours that are hidden would be a guess. */
  move?: ReactNode;
  /** The row's own first action (see who signed up). */
  action?: ReactNode;
  remove: ReactNode;
  editHref: string;
  itemRef?: Ref<HTMLLIElement>;
  style?: CSSProperties;
  dragging?: boolean;
}

/*
 * One row of every admin list: what it is, whether it is public, and what can be done with it. What does not fit the
 * line goes under it, and so does the question of a removal or an error.
 *
 * The slots are wrapped in keyed fragments: a row the server streams in pieces hands them over as lazy elements without
 * a key, and React's development build reports each one next to its siblings as a list child.
 */
export function ListRow({ id, label, handle, lead, children, aside, toggle, move, action, remove, editHref, itemRef, style, dragging }: ListRowProps) {
  return (
    <li ref={itemRef} style={style} data-slot="list-row" data-dragging={dragging ? "" : undefined} className="ad-row">
      <div className="ad-lead -mr-2 empty:hidden">
        <BulkCheckbox id={id} label={label} />
      </div>
      <Fragment key="lead">{lead}</Fragment>
      <div className="ad-name">{children}</div>
      <Fragment key="aside">{aside}</Fragment>
      <div className="ad-switch">
        <Fragment key="toggle">{toggle}</Fragment>
      </div>
      <div className="ad-tools">
        <Fragment key="handle">{handle}</Fragment>
        <Fragment key="move">{move}</Fragment>
        <Fragment key="action">{action}</Fragment>
        <Button asChild variant="line" size="sm">
          <Link href={editHref} aria-label={`Editar: ${label}`}>
            Editar
          </Link>
        </Button>
        <Fragment key="remove">{remove}</Fragment>
      </div>
    </li>
  );
}

/** The end of the forum's category list: where the next one goes. */
export function AddRow({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild variant="line" className="mt-4">
      <Link href={href} data-slot="add-row">
        <Icon name="plus" />
        {children}
      </Link>
    </Button>
  );
}
