import Link from "next/link";

import { Button } from "@/components/ui/button";
import { registrationPageUrl } from "@/interface/public/public-event-extras";

import { CopyLink } from "../../usuarios/_components/copy-link";
import { EmptyState } from "../../_components/empty-state";

interface RegistrationsEmptyStateProps {
  eventId: string;
  slug: string;
  mode: "none" | "unl" | "open";
  isPublished: boolean;
  /** The public origin of this admin; undefined while `AUTH_URL` is not configured. */
  adminOrigin: string | undefined;
}

const EMPTY = "Todavía no hay inscritos.";

/** Why the list is empty depends on how the activity takes registration; the action is the one next step for that case. */
export function RegistrationsEmptyState({ eventId, slug, mode, isPublished, adminOrigin }: RegistrationsEmptyStateProps) {
  // An announcement never takes registration (event-kinds S1).
  if (mode === "none") return <EmptyState icon="users">Esta actividad no pide inscripción.</EmptyState>;

  if (!isPublished) {
    return (
      <EmptyState
        icon="users"
        action={
          <Button asChild>
            <Link href={`/admin/events/${eventId}/edit`}>Revisar y publicar</Link>
          </Button>
        }
      >
        {EMPTY} La actividad está sin publicar.
      </EmptyState>
    );
  }

  // Both ways of registering live on the activity's own page, so the one next step is to share its link (D15).
  const link = registrationPageUrl(slug, adminOrigin);

  return link ? (
    <EmptyState icon="users" action={<CopyLink link={link} label="Enlace de la página de inscripción" />}>
      {EMPTY} Comparte el enlace.
    </EmptyState>
  ) : (
    <EmptyState icon="users" action={<p className="wrap-anywhere text-muted-foreground">/inscripciones/{slug}. Falta configurar AUTH_URL para copiar el enlace completo.</p>}>
      {EMPTY} Comparte el enlace.
    </EmptyState>
  );
}
