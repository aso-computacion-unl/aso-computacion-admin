import type { CSSProperties, ReactNode } from "react";

import { FORUM_LANDING_ERROR_MESSAGES, type ForumLandingErrorCode } from "@/interface/forum/forum-login-errors";
import { PRIVACY_URL } from "@/interface/public/landing-site";

import { AuthAlert } from "../../_components/auth-alert";
import { GoogleButton } from "../../_components/google-button";

import { ForumMetaStrip } from "./forum-meta-strip";
import { FORUM_WRAP } from "./forum-wrap";

interface SignInGateProps {
  /** Why the last sign-in attempt failed (the `?error=` of the landing), if it did. */
  problem?: ForumLandingErrorCode;
  /** A validated forum path to come back to after signing in (`parseForumReturnPath`), if the visitor arrived for a page. */
  next?: string;
}

// Authored on the icon set's 24px grid, but the set has no light bulb and the index wants one stroke weight across all three.
const REASONS: ReadonlyArray<{ word: string; hint: string; icon: ReactNode }> = [
  {
    word: "Preguntar",
    hint: "Dudas de materias",
    icon: (
      <>
        <path d="M4 4.5h16v11H9.5L5 19.5v-4H4z" />
        <path d="M10 8.6a2 2 0 1 1 2.6 1.9c-.5.2-.6.6-.6 1.1M12 13.3h.01" />
      </>
    ),
  },
  {
    word: "Proponer",
    hint: "Talleres y charlas",
    icon: <path d="M9 18h6M10 21h4M12 2.8a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.2 1.1 2.1v.3h5v-.3c0-.9.5-1.6 1.1-2.1A6 6 0 0 0 12 2.8z" />,
  },
  {
    word: "Armar equipo",
    hint: "Para el próximo evento",
    icon: (
      <>
        <circle cx="8" cy="8" r="3" />
        <path d="M2.5 20c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M15.8 14.3c3.2.1 5.7 1.9 5.7 5.7" />
      </>
    ),
  },
];

/**
 * What a visitor sees at /foro (S13, artboard «A · Índice editorial — Entrar»): the meta strip, «Preguntar, proponer,
 * armar equipo» in masked lines, the one way in (Google's own button) and the three reasons as an index 01–03.
 * Nothing of the forum shows before the sign-in.
 */
export function SignInGate({ problem, next }: SignInGateProps) {
  return (
    // `data-bleed`: the forum layout lets the sign-in fill the width under the header.
    <div data-bleed>
      <section
        aria-labelledby="gate-title"
        className={`${FORUM_WRAP} grid pt-[clamp(1.25rem,2.2vw,2rem)] pb-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr] lg:gap-x-[clamp(1.25rem,4.4vw,4rem)]`}
      >
        <ForumMetaStrip place="El foro de Computación" tab="Entre estudiantes" className="mb-[clamp(1.75rem,3vw,2.75rem)] lg:col-span-2" />

        <div className="@container flex flex-col gap-[clamp(2.25rem,3.6vw,3.5rem)]">
          <h1 id="gate-title" className="font-display text-[min(clamp(2.75rem,6.4vw,6.25rem),11.2cqi)] leading-[0.92] font-[860] tracking-[-0.045em] uppercase">
            <span className="forum-mask block">
              <span className="forum-rise">Preguntar,</span>
            </span>{" "}
            <span className="forum-mask block pl-[0.7em] font-extralight font-stretch-[75%] tracking-[-0.025em]">
              <span className="forum-rise" style={{ "--i": 1 } as CSSProperties}>
                proponer,
              </span>
            </span>{" "}
            <span className="forum-mask block">
              <span className="forum-rise" style={{ "--i": 2 } as CSSProperties}>
                armar equipo
              </span>
            </span>
          </h1>

          <div className="flex flex-col items-start gap-4 pb-2">
            {problem ? (
              <AuthAlert className="max-w-[36rem]">
                <p>{FORUM_LANDING_ERROR_MESSAGES[problem]}</p>
              </AuthAlert>
            ) : null}
            <GoogleButton
              href={next ? `/foro/auth/google/start?next=${encodeURIComponent(next)}` : "/foro/auth/google/start"}
              className="group min-h-16 w-full max-w-[31.25rem] justify-start gap-4.5 rounded-none pr-7 pl-6 text-[1.1875rem] font-[650] tracking-[-0.015em] sm:min-h-19 sm:text-[1.375rem] [&_svg]:size-7"
            >
              {problem ? "Entrar de nuevo con Google" : "Entrar con Google"}
              <span aria-hidden="true" className="ml-auto text-[1.625rem] font-normal transition-transform duration-300 group-hover:translate-x-1.5">
                →
              </span>
            </GoogleButton>
            <p className="max-w-[44ch] text-mist">
              Solo con su correo <strong className="font-semibold text-foreground">@unl.edu.ec</strong>. La primera vez se crea su cuenta.
            </p>
            <a href={PRIVACY_URL} className="inline-flex min-h-11 items-center text-mist underline underline-offset-4 hover:text-foreground">Política de privacidad</a>
          </div>
        </div>

        <ol className="mt-14 self-end border-t-2 border-foreground lg:mt-0">
          {REASONS.map((reason, index) => (
            <li key={reason.word} className="forum-settle grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-border py-6" style={{ "--i": index + 2 } as CSSProperties}>
              <span aria-hidden="true" className="font-mono text-[0.8125rem] tracking-[0.1em] text-mist">
                0{index + 1}
              </span>
              <h2 className="font-display text-[clamp(2.5rem,3.8vw,3.75rem)] leading-[0.95] font-extralight font-stretch-[75%] tracking-[-0.025em] uppercase">{reason.word}</h2>
              <p className="col-start-2 font-mono text-sm leading-tight font-medium tracking-[0.06em] text-mist uppercase">{reason.hint}</p>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
                className="col-start-3 row-span-2 row-start-1 size-12"
              >
                {reason.icon}
              </svg>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
