"use client";

import { useState, useTransition, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { selectAll, settle, toggle } from "@/interface/admin/bulk/bulk-selection";
import { deleteOrphanImages } from "@/interface/admin/media/actions";
import { formatBytes } from "@/interface/admin/media/media-labels";
import { deleteInBatches } from "@/interface/admin/media/orphan-batches";
import { pluralize } from "@/interface/admin/publication-summary";
import { thumbnailUrl } from "@/lib/cloudinary-thumbnail";

import { SectionTitle } from "../../../_components/section-title";
import { useToast } from "../../../_components/toast";

export interface OrphanItem {
  publicId: string;
  url: string;
  width: number;
  height: number;
  bytes: number;
  /** Already formatted on the server, so the server and the browser agree on the day. */
  uploaded: string;
  deletable: boolean;
}

/**
 * The second half of the cleanup: the images the dry run found, each with a checkbox (the ones
 * uploaded in the last 24 hours have none). Nothing is destroyed until the person has chosen
 * images and confirmed; what could not be deleted stays selected with its reason. The images fill the
 * frame; the selection, the deletion and the store's `pager` live in a 22rem side panel (below on a phone).
 */
export function OrphanCleanup({ items, pager }: { items: readonly OrphanItem[]; pager: ReactNode }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [failures, setFailures] = useState<{ id: string; error: string }[]>([]);
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const { notify } = useToast();
  const shown = items.filter((item) => !removed.has(item.publicId));
  const deletable = shown.filter((item) => item.deletable).map((item) => item.publicId);
  const allSelected = deletable.length > 0 && deletable.every((id) => selected.has(id));

  function run() {
    const chosen = [...selected];

    setProblem(null);
    setFailures([]);
    startTransition(async () => {
      // A long selection goes as several requests (each has its own time limit); what finished is kept.
      const { results, problem: stopped } = await deleteInBatches(chosen, deleteOrphanImages);
      const outcome = settle(selected, results);

      setConfirming(false);
      setProblem(stopped);
      setSelected(outcome.remaining);
      setFailures(outcome.failures);
      setRemoved((previous) => new Set([...previous, ...results.filter((item) => item.ok).map((item) => item.id)]));
      if (outcome.okCount > 0) notify(`${pluralize(outcome.okCount, "imagen eliminada", "imágenes eliminadas")}.`);
    });
  }

  if (shown.length === 0) {
    return (
      <div className="ad-sheet grid gap-4">
        <p className="text-muted-foreground">No hay imágenes sin uso en esta página.</p>
        {pager}
      </div>
    );
  }

  return (
    <div className="ad-beside">
      <section aria-label="Imágenes sin uso" className="min-w-0">
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4">
          {shown.map((item) => (
            <li key={item.publicId} className="grid content-start gap-3 rounded-card bg-card p-4">
              {/* Remote Cloudinary asset, requested at thumbnail size; a plain <img> is enough in the admin. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbnailUrl(item.url, 240, 160)}
                alt=""
                loading="lazy"
                decoding="async"
                width={240}
                height={160}
                className="aspect-3/2 w-full rounded-2xl bg-muted object-cover"
              />
              <div className="grid gap-1">
                <p className="text-[0.875rem] break-all text-muted-foreground">{item.publicId}</p>
                <p className="text-[0.875rem] text-muted-foreground">
                  {item.width}×{item.height}, {formatBytes(item.bytes)}, {item.uploaded}
                </p>
              </div>
              {item.deletable ? (
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
                  <input
                    type="checkbox"
                    checked={selected.has(item.publicId)}
                    disabled={pending}
                    onChange={() => setSelected((previous) => toggle(previous, item.publicId))}
                    aria-label={`Seleccionar: ${item.publicId}`}
                    className="size-5 cursor-pointer accent-action"
                  />
                  Eliminar
                </label>
              ) : (
                <p className="text-[0.9375rem] text-muted-foreground">Recién subida</p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <aside aria-labelledby="selection-title" className="ad-sheet grid gap-4 lg:sticky lg:top-5">
        <SectionTitle id="selection-title">Selección</SectionTitle>
        <div className="grid gap-2">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
            <input
              type="checkbox"
              checked={allSelected}
              disabled={pending || deletable.length === 0}
              onChange={() => setSelected(selectAll(deletable, !allSelected))}
              className="size-5 shrink-0 cursor-pointer accent-action"
            />
            Seleccionar todas
          </label>
          <p role="status" className="text-muted-foreground">
            {selected.size === 0 ? "Nada seleccionado" : pluralize(selected.size, "seleccionada", "seleccionadas")}
          </p>
        </div>
        {selected.size > 0 && !confirming ? (
          <Button variant="danger" className="w-full" onClick={() => setConfirming(true)}>
            Eliminar las seleccionadas
          </Button>
        ) : null}
        {confirming ? (
          <div role="group" aria-label="Confirmar: eliminar imágenes" className="grid gap-3 rounded-[1.25rem] bg-wash p-4">
            <p>
              ¿Eliminar {pluralize(selected.size, "imagen", "imágenes")} para siempre? Esto no se puede deshacer.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" size="sm" busy={pending} aria-disabled={pending || undefined} onClick={() => !pending && run()}>
                Sí, eliminar definitivamente
              </Button>
              <Button variant="line" size="sm" aria-disabled={pending || undefined} onClick={() => !pending && setConfirming(false)} autoFocus>
                No, conservar
              </Button>
            </div>
          </div>
        ) : null}

        {problem ? (
          <p role="alert" className="font-semibold text-danger">
            {problem}
          </p>
        ) : null}
        {failures.length > 0 ? (
          <div role="alert" className="grid gap-1.5">
            <p className="font-semibold text-danger">{failures.length === 1 ? "1 imagen no se eliminó:" : `${failures.length} imágenes no se eliminaron:`}</p>
            <ul className="grid gap-1 pl-4">
              {failures.map((failure) => (
                <li key={failure.id} className="list-disc wrap-anywhere">
                  {failure.id}: {failure.error}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {pager}
      </aside>
    </div>
  );
}
