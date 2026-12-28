/** The codes the Google routes put in `/login?error=`. */
export const LOGIN_ERROR_MESSAGES = {
  denied: "Esta cuenta no tiene acceso.",
  throttled: "Demasiados intentos. Intenta de nuevo más tarde.",
  unavailable: "El acceso no está disponible en este momento. Intenta de nuevo en unos minutos.",
  failed: "No se pudo completar el acceso con Google. Intenta de nuevo.",
  invite: "La invitación no es válida, ya se usó, venció o no corresponde a esa cuenta de Google.",
  verification: "No pudimos verificar tu cuenta de Google. Intenta de nuevo en unos minutos.",
} as const;

export type LoginErrorCode = keyof typeof LOGIN_ERROR_MESSAGES;

/** The message for a `?error=` value, or nothing for a value that is not one of ours (the URL is user input). */
export function loginErrorMessage(code: string | string[] | undefined): string | undefined {
  return typeof code === "string" && Object.hasOwn(LOGIN_ERROR_MESSAGES, code) ? LOGIN_ERROR_MESSAGES[code as LoginErrorCode] : undefined;
}

/** Shown on `/login` when the Google variables are half set. It names no variable: the operator reads the logs. */
export const CONFIG_INCOMPLETE_MESSAGE = "Configuración incompleta: el acceso con Google no está disponible. Avisa a quien administra el sitio.";
