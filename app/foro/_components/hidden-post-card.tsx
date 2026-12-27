import { Icon } from "@/components/icons";

import { ROW } from "./post-card";

/** One line and no text, author, time, reactions or actions. */
export function HiddenPostNote() {
  return (
    <p className="flex items-center gap-2.5 text-muted-foreground">
      <Icon name="lock" className="size-5 shrink-0" />
      Respuesta oculta por la moderación
    </p>
  );
}

/**
 * What the conversation shows where the moderation hid a reply. It takes nothing but the anchor, so nothing of the
 * reply can reach the browser through it.
 */
export function HiddenPostCard({ id }: { id: string }) {
  return (
    <li className={ROW}>
      <article id={id}>
        <HiddenPostNote />
      </article>
    </li>
  );
}
