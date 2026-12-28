import Link from "next/link";

import { Button } from "@/components/ui/button";

import { ForumMessage } from "./_components/forum-message";

// An unknown category, a missing question and one the moderation hid look the same on purpose, so the copy names no kind of page.
export default function ForumNotFound() {
  return (
    <ForumMessage
      slot="not-found-state"
      title="No encontramos esta página."
      actions={
        <Button asChild>
          <Link href="/foro">Volver al foro</Link>
        </Button>
      }
    >
      <p>Puede que la hayan quitado o que el enlace esté incompleto.</p>
    </ForumMessage>
  );
}
