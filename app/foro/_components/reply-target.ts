import type { MouseEvent } from "react";

/** The id of the block around the reply form of a thread: what leads to it links here. */
export const REPLY_ID = "responder";

/**
 * Follows a link to the reply form and puts the caret in it. The fragment jump would take the focus back from the box
 * (Chrome), so this scrolls by itself, with the page's scroll-behavior (smooth unless motion is reduced). Before
 * hydration the link jumps as usual.
 */
export function goToReplyForm(event: MouseEvent, formId: string) {
  const form = document.getElementById(formId);
  if (!form) return;

  event.preventDefault();
  form.scrollIntoView?.({ block: "start" });
  form.querySelector("textarea")?.focus({ preventScroll: true });
}
