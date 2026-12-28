/**
 * What the conversation shows where the moderation hid a reply: one line and no text, author, time, reactions or
 * actions. It takes nothing but the anchor, so nothing of the reply can reach the browser through it.
 */
export function HiddenPostCard({ id }: { id: string }) {
  return (
    <li id={id} className="fo-reply is-hidden">
      <p>Respuesta oculta por la moderación.</p>
    </li>
  );
}
