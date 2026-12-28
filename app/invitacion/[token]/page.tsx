import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/interface/admin/role-labels";
import { getInvitationForLink } from "@/interface/auth/invitation-read";
import { LANDING_URL } from "@/interface/public/landing-site";

import { Door, DoorGoogleButton } from "../../_components/door";

export const metadata: Metadata = {
  title: "Invitación — ASO Computación",
  description: "Invitación al panel de administración de ASO Computación.",
  robots: { index: false, follow: false },
};

// Whether the link still works changes with time and with the admin's actions.
export const dynamic = "force-dynamic";

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invitation = await getInvitationForLink(token);

  if (!invitation) {
    return (
      <Door titleId="invitation-title" title="Esta invitación ya no sirve.">
        <p className="max-w-136 text-lg text-slate">Ya se usó, venció o la anularon. Pide una nueva a quien te la envió.</p>
        <Button asChild>
          <a href={`${LANDING_URL}/`}>Ir a la página</a>
        </Button>
        <Link href="/login" className="inline-flex min-h-11 items-center rounded-full font-semibold text-link hover:underline hover:underline-offset-4">
          Ya tengo acceso al panel
        </Link>
      </Door>
    );
  }

  return (
    <Door titleId="invitation-title" title="Te invitaron al panel.">
      <p className="max-w-136 text-lg">
        Vas a editar el sitio de ASO Computación como {ROLE_LABELS[invitation.role].toLowerCase()}. La invitación es para{" "}
        <strong className="font-semibold wrap-anywhere">{invitation.email}</strong>.
      </p>
      <DoorGoogleButton href={`/auth/google/start?invite=${encodeURIComponent(token)}`} />
    </Door>
  );
}
