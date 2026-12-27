import { GoogleButton } from "../../_components/google-button";

import { FORUM_BAND, FORUM_WRAP } from "./forum-wrap";

/**
 * What /foro shows the member the moderation suspended, in place of the sign-in: why they are out and who to write
 * to. It carries nothing of the forum and nothing about the person (not even their name), and it is shown only to
 * the holder of that member's own session cookie (`hasSuspendedForumSession`). The way in with another account stays.
 */
export function SuspensionNotice({ next }: { next?: string }) {
  return (
    // `data-bleed`: like the sign-in, it fills the width under the header.
    <div data-bleed>
      <section aria-labelledby="suspension-title" data-ground="blue" className={`${FORUM_BAND} min-h-dvh`}>
        <div className={`${FORUM_WRAP} grid justify-items-start gap-6 pt-[clamp(2.5rem,12vh,8rem)] pb-16`}>
          <h1 id="suspension-title" className="max-w-[16ch] font-display text-[clamp(2.125rem,5.4vw,4.75rem)] leading-none">
            Tu cuenta del foro está suspendida
          </h1>
          <div className="grid max-w-[38rem] gap-3 text-lg leading-relaxed sm:text-xl">
            <p>La moderación suspendió tu cuenta, por eso no puedes ver ni publicar en el foro.</p>
            <p>
              Si crees que es un error o quieres pedir que la reactiven, <strong className="font-bold">escribe a la directiva de ASO</strong>.
            </p>
          </div>
          <GoogleButton href={next ? `/foro/auth/google/start?next=${encodeURIComponent(next)}` : "/foro/auth/google/start"} className="min-h-15 text-center text-lg">
            Entrar con otra cuenta de Google
          </GoogleButton>
        </div>
      </section>
    </div>
  );
}
