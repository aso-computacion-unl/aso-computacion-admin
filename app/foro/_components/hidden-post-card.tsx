import { AuthorSeal } from "./author-seal";
import { ROW } from "./post-card";

export const HIDDEN_POST_TEXT = "Respuesta oculta por la moderación";

/**
 * What the conversation shows where the moderation hid a reply: the same row, with one line and no text, author,
 * time, reactions or actions. It takes nothing but the anchor, so nothing of the reply can reach the browser through it.
 */
export function HiddenPostCard({ id }: { id: string }) {
  return (
    <li className={ROW}>
      <AuthorSeal icon="lock" />
      <article id={id} className="min-w-0 scroll-mt-24 self-center border border-dashed border-border px-4 py-3 text-mist">
        <p>{HIDDEN_POST_TEXT}</p>
      </article>
    </li>
  );
}
