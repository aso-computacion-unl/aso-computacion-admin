import type { Metadata } from "next";

import { Brackets } from "@/components/brand/brackets";
import { Icon } from "@/components/icons";
import { loginAvailability } from "@/infrastructure/auth/auth-config";
import { login } from "@/interface/auth/actions";
import { CONFIG_INCOMPLETE_MESSAGE, loginErrorMessage } from "@/interface/auth/login-errors";
import { reportAuthConfigProblems } from "@/interface/auth/report-auth-config";
import { PRIVACY_URL } from "@/interface/public/landing-site";
import { ADMIN_APP } from "@/interface/pwa/app-metadata";

import { AuthAlert } from "../_components/auth-alert";
import { BrandLogo } from "../_components/brand-mark";
import { GoogleButton } from "../_components/google-button";
import { InstallApp } from "../_components/install-app";
import { ServiceWorker } from "../_components/service-worker";

import { LoginForm } from "./_components/login-form";

export const metadata: Metadata = {
  title: "Acceso — ASO Computación",
  description: "Acceso administrativo para ASO Computación.",
  ...ADMIN_APP,
};

// Which ways in exist depends on the environment, and `?error=` is per request.
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { google, emergency, problems } = loginAvailability();
  const misconfigured = problems.length > 0;
  const error = misconfigured ? CONFIG_INCOMPLETE_MESSAGE : loginErrorMessage((await searchParams).error);

  reportAuthConfigProblems(problems);

  return (
    <main className="grid min-h-dvh grid-cols-[minmax(0,1fr)] place-items-center p-4 sm:p-10">
      <Brackets className="w-full max-w-140">
        <section
          aria-labelledby="login-title"
          className="grid justify-items-center gap-5 text-center"
        >
          <BrandLogo alt="" width={96} className="h-auto w-24" />
          <p className="text-lg font-bold text-link">Admin</p>
          <h1 id="login-title" className="font-display text-[clamp(1.75rem,10vw,2.25rem)] leading-none sm:text-[2.75rem]">
            ASO Computación
          </h1>

          {error ? (
            <AuthAlert className="w-full text-left">
              <p>{error}</p>
            </AuthAlert>
          ) : null}
          {/* A plain link, not next/link: it must not be prefetched, it starts a redirect flow. */}
          {google ? <GoogleButton href="/auth/google/start" className="min-h-16 w-full text-xl">Entrar con Google</GoogleButton> : null}
          {misconfigured && emergency ? <PasswordForm /> : null}
          {google && emergency ? (
            <details className="emergency w-full">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold text-sky hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky [&::-webkit-details-marker]:hidden">
                <Icon name="lock" className="size-4.5" />
                Acceso de emergencia
              </summary>
              <div className="mt-3 grid gap-3 text-left">
                <p className="text-[0.9375rem] text-mist">Solo si Google no está disponible. Queda registrado.</p>
                <LoginForm action={login} />
              </div>
            </details>
          ) : null}
          {google || misconfigured ? null : <PasswordForm />}
          <InstallApp />
          <a href={PRIVACY_URL} className="inline-flex min-h-11 items-center text-[0.9375rem] text-mist underline underline-offset-4 hover:text-foreground">Política de privacidad</a>
        </section>
      </Brackets>
      <ServiceWorker />
    </main>
  );
}

function PasswordForm() {
  return (
    <div className="w-full text-left">
      <LoginForm action={login} />
    </div>
  );
}
