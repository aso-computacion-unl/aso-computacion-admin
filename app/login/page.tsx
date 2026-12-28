import type { Metadata } from "next";

import { Icon } from "@/components/icons";
import { loginAvailability } from "@/infrastructure/auth/auth-config";
import { login } from "@/interface/auth/actions";
import { CONFIG_INCOMPLETE_MESSAGE, loginErrorMessage } from "@/interface/auth/login-errors";
import { reportAuthConfigProblems } from "@/interface/auth/report-auth-config";
import { PRIVACY_URL } from "@/interface/public/landing-site";
import { ADMIN_APP } from "@/interface/pwa/app-metadata";

import { AuthAlert } from "../_components/auth-alert";
import { Door, DoorGoogleButton } from "../_components/door";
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
    <>
      <Door
        titleId="login-title"
        title="Entra al panel."
        foot={
          <>
            {google && emergency ? (
              <details className="emergency w-full">
                <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full px-3 font-semibold text-slate hover:text-ink [&::-webkit-details-marker]:hidden">
                  <Icon name="lock" className="size-4.5" />
                  Acceso de emergencia
                </summary>
                <div className="grid gap-3 pt-2 pb-4 text-left">
                  <p className="text-[0.9375rem] text-slate">Solo si Google no está disponible. Queda registrado.</p>
                  <LoginForm action={login} />
                </div>
              </details>
            ) : null}
            <InstallApp />
            <a href={PRIVACY_URL} className="inline-flex min-h-11 items-center text-[0.9375rem] text-slate underline underline-offset-4 hover:text-ink">Política de privacidad</a>
          </>
        }
      >
        {error ? (
          <AuthAlert className="w-full max-w-136 text-left">
            <p>{error}</p>
          </AuthAlert>
        ) : null}
        {google ? <DoorGoogleButton href="/auth/google/start" /> : null}
        {(misconfigured && emergency) || !(google || misconfigured) ? <PasswordForm /> : null}
      </Door>
      <ServiceWorker />
    </>
  );
}

function PasswordForm() {
  return (
    <div className="w-full max-w-96 text-left">
      <LoginForm action={login} />
    </div>
  );
}
