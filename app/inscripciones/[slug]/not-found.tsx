import Link from "next/link";

import { Button } from "@/components/ui/button";

import { ScreenMessage } from "../_components/ticket-parts";

export default function EventNotFound() {
  return (
    <ScreenMessage
      title="No encontramos esa actividad."
      actions={
        <Button asChild>
          <Link href="/inscripciones">Ver las que vienen</Link>
        </Button>
      }
    >
      <p>Puede que ya no esté publicada o que el enlace esté incompleto.</p>
    </ScreenMessage>
  );
}
