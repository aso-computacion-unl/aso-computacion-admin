import Link from "next/link";

import { getAdminOrphanScan } from "@/interface/admin/media/media-cleanup-admin-read";
import { parseMediaCursor } from "@/interface/admin/media/media-labels";
import { pluralize } from "@/interface/admin/publication-summary";

import { PageHeader } from "../../_components/page-header";
import { EmptyState } from "../../_components/empty-state";
import { OrphanCleanup } from "./_components/orphan-cleanup";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

export default async function AdminImageCleanupPage({ searchParams }: { searchParams: Promise<{ despues?: string | string[] }> }) {
  const cursor = parseMediaCursor((await searchParams).despues);
  const scan = await getAdminOrphanScan(cursor);

  return (
    <div className="ad-page">
      <PageHeader
        title="Imágenes sin uso"
        description="Nada se borra hasta que elijas y confirmes. Lo subido en las últimas 24 horas no se puede elegir."
        back={{ href: "/admin/papelera", label: "Papelera" }}
      />
      {scan.status === "ok" && scan.notManaged > 0 ? (
        <p role="status" className="text-muted-foreground">
          {pluralize(scan.notManaged, "imagen queda", "imágenes quedan")} fuera: esta revisión no cubre su carpeta.
        </p>
      ) : null}
      {scan.status === "unavailable" || scan.status === "error" ? (
        <section className="ad-sheet">
          <EmptyState icon="image">{scan.status === "error" ? "No pudimos leer las imágenes. Inténtalo en unos minutos." : "El almacén de imágenes no está configurado."}</EmptyState>
        </section>
      ) : null}
      {scan.status === "ok" ? (
        // Keyed by the page: a new page starts with a clean selection. The store's pager sits in the selection panel, next to the decision.
        <OrphanCleanup
          key={cursor ?? "first"}
          items={scan.orphans.map((orphan) => ({
            publicId: orphan.publicId,
            url: orphan.url,
            width: orphan.width,
            height: orphan.height,
            bytes: orphan.bytes,
            uploaded: orphan.createdAt.toLocaleDateString("es-EC", { timeZone: "America/Guayaquil", dateStyle: "medium" }),
            deletable: orphan.deletable,
          }))}
          pager={
            <nav aria-label="Paginación" className="grid justify-items-start gap-2 text-muted-foreground">
              {cursor ? (
                <Link href="/admin/papelera/imagenes" className="ad-link">
                  Volver al principio
                </Link>
              ) : null}
              {scan.nextCursor ? (
                <Link href={`/admin/papelera/imagenes?despues=${encodeURIComponent(scan.nextCursor)}`} rel="next" className="ad-link">
                  Revisar las siguientes
                </Link>
              ) : (
                <p role="status">Se revisó todo el almacén.</p>
              )}
            </nav>
          }
        />
      ) : null}
    </div>
  );
}
