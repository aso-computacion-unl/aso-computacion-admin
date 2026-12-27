import { Brackets } from "@/components/brand/brackets";
import { FORUM_LANDING_ERROR_MESSAGES, type ForumLandingErrorCode } from "@/interface/forum/forum-login-errors";
import { PRIVACY_URL } from "@/interface/public/landing-site";

import { AuthAlert } from "../../_components/auth-alert";
import { GoogleButton } from "../../_components/google-button";

import { FORUM_BAND, FORUM_WRAP, PAPER_STATES } from "./forum-wrap";

interface SignInGateProps {
  /** Why the last sign-in attempt failed (the `?error=` of the landing), if it did. */
  problem?: ForumLandingErrorCode;
  /** A validated forum path to come back to after signing in (`parseForumReturnPath`), if the visitor arrived for a page. */
  next?: string;
}

/** The landing's three sentences (its section «Foro»), each with what the forum gives back. */
const VOICES = [
  { say: "No entiendo un tema.", get: "Pregunta y te responde alguien que ya pasó esa materia." },
  { say: "Busco equipo.", get: "Cuenta qué te falta y encuentra con quién armarlo." },
  { say: "Tengo una idea.", get: "Proponla y descubre quién más se suma." },
] as const;

/**
 * What a visitor sees at /foro: the landing's idea goes on, so they come in through their own problem. The brackets hold
 * the three sentences and the one way in, Google's own button. Nothing of the forum shows before the sign-in.
 */
export function SignInGate({ problem, next }: SignInGateProps) {
  return (
    // `data-bleed`: the forum layout lets the sign-in fill the width under the header.
    <div data-bleed>
      <section aria-labelledby="gate-title" data-ground="blue" className={`${FORUM_BAND} min-h-dvh`}>
        <div className={`${FORUM_WRAP} pt-5 pb-10 sm:pt-[clamp(1.5rem,4.5vh,3.5rem)]`}>
          <h1 id="gate-title" className="font-display text-[clamp(1.5rem,2.9vw,2.75rem)] leading-[1.05]">
            ¿Con qué vienes?
          </h1>

          <Brackets className="mt-1 -mx-2 sm:mx-0 sm:mt-3 lg:[--u:1px]">
            <div className="grid gap-x-[clamp(2rem,4vw,4.5rem)] gap-y-7 xl:grid-cols-[minmax(0,1fr)_23rem] xl:items-end">
              <ul className="grid gap-4 sm:gap-[clamp(1rem,3.4vh,2.25rem)]">
                {VOICES.map(({ say, get }) => (
                  <li key={say}>
                    <h2 className="text-[clamp(1.625rem,8.2vw,3rem)] leading-none lg:text-[clamp(3rem,5.2vw,5.25rem)] font-extrabold tracking-[-0.045em]">{say}</h2>
                    <p className="mt-1.5 max-w-[34ch] leading-snug text-muted-foreground sm:max-w-none sm:text-[clamp(1.125rem,1.4vw,1.375rem)]">{get}</p>
                  </li>
                ))}
              </ul>

              <div className="grid max-w-[31rem] content-end justify-items-start gap-3 xl:pb-1">
                {problem ? (
                  <AuthAlert className={PAPER_STATES}>
                    <p>{FORUM_LANDING_ERROR_MESSAGES[problem]}</p>
                  </AuthAlert>
                ) : null}
                <GoogleButton
                  href={next ? `/foro/auth/google/start?next=${encodeURIComponent(next)}` : "/foro/auth/google/start"}
                  className="min-h-15 w-full px-3 text-[1.0625rem] sm:min-h-17 sm:text-[1.375rem] [&_svg]:size-6"
                >
                  {problem ? "Entrar de nuevo con Google" : "Entrar con Google"}
                </GoogleButton>
                <p className="leading-snug">
                  Necesitas tu cuenta <strong className="font-bold">@unl.edu.ec</strong>. La primera vez se crea tu perfil.
                </p>
                <a href={PRIVACY_URL} className="inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4 hover:text-foreground">
                  Política de privacidad
                </a>
              </div>
            </div>
          </Brackets>
        </div>
      </section>
    </div>
  );
}
