import type { ReactNode } from "react";

import { Icon } from "@/components/icons";
import { LANDING_URL } from "@/interface/public/landing-site";

import { BrandIsotype } from "./brand-mark";
import { GoogleButton } from "./google-button";

interface DoorProps {
  titleId: string;
  title: string;
  /** What to do here, under the title. */
  children: ReactNode;
  /** The quiet ways out, at the foot. */
  foot?: ReactNode;
}

/** The way into the panel (sign-in and invitation): one sky ground, the mark, a large title and one thing to do. */
export function Door({ titleId, title, children, foot }: DoorProps) {
  return (
    <main className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr_auto] justify-items-center gap-6 bg-wash pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1.25rem,3.3vw,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,3.3vw,env(safe-area-inset-left))] text-center">
      <a href={`${LANDING_URL}/`} className="inline-flex min-h-11 items-center gap-1.5 justify-self-start rounded-full font-semibold text-link hover:text-blue-deep hover:underline hover:underline-offset-4">
        <Icon name="left" className="size-4.5" />
        Volver a la página
      </a>
      <section aria-labelledby={titleId} className="grid w-full content-center justify-items-center gap-6">
        <BrandIsotype alt="ASO Computación" width={112} height={126} className="h-auto w-22 md:w-28" />
        <h1 id={titleId} className="mt-2 max-w-[12ch] font-display text-[clamp(3rem,7.4vw,7.5rem)] leading-[0.98]">
          {title}
        </h1>
        {children}
      </section>
      {foot ? <div className="grid w-full max-w-96 justify-items-center gap-1">{foot}</div> : null}
    </main>
  );
}

/** The shared Google button as the one solid blue of the door, with Google's mark on its own white circle. */
export function DoorGoogleButton({ href }: { href: string }) {
  return (
    <GoogleButton
      href={href}
      className="mt-2 min-h-16 gap-4 border-0 bg-blue pr-9 pl-3.5 text-[1.1875rem] text-paper hover:bg-blue-deep max-md:w-full [&>svg]:box-content [&>svg]:rounded-full [&>svg]:bg-paper [&>svg]:p-2.25"
    >
      Entrar con Google
    </GoogleButton>
  );
}
