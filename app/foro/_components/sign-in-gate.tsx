import { Icon } from "@/components/icons";
import { FORUM_LANDING_ERROR_MESSAGES, type ForumLandingErrorCode } from "@/interface/forum/forum-login-errors";
import { PRIVACY_URL } from "@/interface/public/landing-site";

import { AuthAlert } from "../../_components/auth-alert";
import { GoogleButton } from "../../_components/google-button";

interface SignInGateProps {
  /** Why the last sign-in attempt failed (the `?error=` of the landing), if it did. */
  problem?: ForumLandingErrorCode;
  /** A validated forum path to come back to after signing in (`parseForumReturnPath`), if the visitor arrived for a page. */
  next?: string;
}

/** What people come with, said as they would say it. */
const WANTS = ["No entiendo un tema.", "Busco equipo.", "Tengo una idea."];

/**
 * What a visitor sees at /foro: «¿Con qué vienes?», Google's own button and three ways to answer, each the same way in.
 * Nothing of the forum shows before the sign-in, not even which categories it has.
 */
export function SignInGate({ problem, next }: SignInGateProps) {
  const signIn = next ? `/foro/auth/google/start?next=${encodeURIComponent(next)}` : "/foro/auth/google/start";

  return (
    <section aria-labelledby="gate-title" className="fo-gate">
      <div className="fo-gate-head">
        <h1 id="gate-title">¿Con qué vienes?</h1>
        {problem ? (
          <AuthAlert className="max-w-[36rem]">
            <p>{FORUM_LANDING_ERROR_MESSAGES[problem]}</p>
          </AuthAlert>
        ) : null}
        <GoogleButton href={signIn} className="min-h-14 px-7 text-[1.0625rem]">
          {problem ? "Entrar de nuevo con Google" : "Entrar con Google"}
        </GoogleButton>
        <div>
          <p className="fo-small flex items-center gap-2">
            <Icon name="lock" className="size-4.5" />
            Solo cuentas @unl.edu.ec.
          </p>
          <a href={PRIVACY_URL} className="fo-link text-[0.9375rem]">
            Política de privacidad
          </a>
        </div>
      </div>
      <ul className="fo-wants">
        {WANTS.map((want) => (
          <li key={want}>
            {/* Plain links, not next/link: they start a redirect flow and must not be prefetched. */}
            <a href={signIn}>
              {want}
              <span className="sr-only"> Entrar con Google</span>
              <Icon name="right" className="size-6.5 shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
