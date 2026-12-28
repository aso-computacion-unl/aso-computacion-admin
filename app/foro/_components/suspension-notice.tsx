import Link from "next/link";

import { Button } from "@/components/ui/button";

import { GoogleButton } from "../../_components/google-button";

import { ForumMessage } from "./forum-message";

/**
 * What /foro shows the member the moderation suspended, in place of the sign-in: that they are out and who to talk
 * to. It carries nothing of the forum and nothing about the person (not even their name), and it is shown only to
 * the holder of that member's own session cookie (`hasSuspendedForumSession`). The way in with another account stays.
 */
export function SuspensionNotice({ next }: { next?: string }) {
  return (
    <ForumMessage
      title="Tu cuenta del foro está suspendida."
      actions={
        <>
          <GoogleButton href={next ? `/foro/auth/google/start?next=${encodeURIComponent(next)}` : "/foro/auth/google/start"} className="min-h-13 px-6 text-center">
            Entrar con otra cuenta
          </GoogleButton>
          <Button asChild variant="line" className="bg-paper hover:bg-pale">
            <Link href="/inscripciones">Ver inscripciones</Link>
          </Button>
        </>
      }
    >
      <p>Si crees que es un error, habla con la directiva de la ASO.</p>
    </ForumMessage>
  );
}
