"use client";

import { useId, useState } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { getAdminEventRegistrations } from "@/interface/admin/event-registrations/registrations-admin-read";
import { pluralize } from "@/interface/admin/publication-summary";
import { cn } from "@/lib/utils";

import { RegistrationDeleteButton } from "./registration-delete-button";
import { formatWhen, MODE_LABELS } from "./registration-format";

type Registration = NonNullable<Awaited<ReturnType<typeof getAdminEventRegistrations>>>["registrations"][number];

const LINK_FAILED = "No se pudo copiar el enlace. Abre la página y cópialo de la barra.";
const COPY_FAILED = "No se pudieron copiar los correos. Cópialos de la tabla o descarga la lista.";

/** Lowercase and without accents, so «jose» finds «José». */
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** What the role may do with the personal data: shown over the people, and over an empty list too. */
export function PrivacyHint({ canManage }: { canManage: boolean }) {
  return (
    <p className="text-[0.9375rem] text-muted-foreground">
      Son datos personales: úsalos solo para organizar la actividad.{canManage ? "" : " Solo quien administra puede descargarlos o quitar a alguien."}
    </p>
  );
}

/** ADMIN only: the CSV of the event's people, offered even before anyone registers, as it always was. */
export function ExportLink({ eventId }: { eventId: string }) {
  return (
    <Button asChild variant="line" size="sm">
      <a href={`/admin/events/${eventId}/registrations/export`} download>
        <Icon name="down" className="size-4" />
        Descargar la lista
      </a>
    </Button>
  );
}

interface PeopleTableProps {
  eventId: string;
  title: string;
  registrations: Registration[];
  /** ADMIN only: copy the emails, export and delete. */
  canManage: boolean;
  /** The public page of the activity, to share it; absent while it is not published. */
  link?: string;
}

/**
 * The people of one event: a search over name and email, the admin's copy and export, and the table. Its columns
 * follow how the people registered: a UNL account brings only a name and an email, so those events show no empty
 * open-form columns.
 */
export function PeopleTable({ eventId, title, registrations, canManage, link }: PeopleTableProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const needle = fold(query.trim());
  const shown = needle === "" ? registrations : registrations.filter((person) => fold(`${person.name} ${person.email}`).includes(needle));
  const openForm = registrations.some((person) => person.mode === "open");
  const mixed = openForm && registrations.some((person) => person.mode === "unl");

  async function copyEmails() {
    try {
      await navigator.clipboard.writeText(shown.map((person) => person.email).join(", "));
      setCopied(`${pluralize(shown.length, "correo copiado", "correos copiados")}.`);
    } catch {
      // No clipboard (insecure context, denied permission): the emails stay in the table and the export.
      setCopied(COPY_FAILED);
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Enlace copiado.");
    } catch {
      setCopied(LINK_FAILED);
    }
  }

  return (
    <>
      <div className="ad-search flex-none">
        <label htmlFor={searchId} className="sr-only">
          Buscar por nombre o correo
        </label>
        <span aria-hidden="true">
          <Icon name="search" />
        </span>
        <input id={searchId} type="search" placeholder="Buscar por nombre o correo" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
      </div>

      {shown.length === 0 ? (
        <p role="status" className="rounded-[1.25rem] bg-pale p-6 text-[1.3125rem] font-semibold wrap-anywhere">{`Nadie con «${query.trim()}».`}</p>
      ) : (
        // `relative` keeps the screen-reader-only text inside the scroll area instead of widening the page.
        <section className="relative overflow-x-auto" aria-label="Lista de inscritos">
          <table className="ad-table">
            <caption className="sr-only">Inscritos en {title}</caption>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">{openForm ? "Correo" : "Correo UNL"}</th>
                {mixed ? <th scope="col">Forma</th> : null}
                {openForm ? (
                  <>
                    <th scope="col">Institución</th>
                    <th scope="col">Carrera</th>
                    <th scope="col">Ciclo</th>
                  </>
                ) : null}
                <th scope="col">Se inscribió</th>
                {canManage ? (
                  <th scope="col">
                    <span className="sr-only">Quitar</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {shown.map((person) => (
                <tr key={person.id}>
                  <th scope="row">{person.name}</th>
                  <td>{person.email}</td>
                  {mixed ? <td>{MODE_LABELS[person.mode]}</td> : null}
                  {openForm ? (
                    <>
                      <td>{person.institution ?? "—"}</td>
                      <td>{person.career ?? "—"}</td>
                      <td>
                        <span className="ad-cell-label">Ciclo </span>
                        {person.semester ?? "—"}
                      </td>
                    </>
                  ) : null}
                  <td className="tabular-nums">{formatWhen(person.createdAt)}</td>
                  {canManage ? (
                    <td data-cell="actions">
                      <RegistrationDeleteButton eventId={eventId} registrationId={person.id} name={person.name} />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {link ? (
          <>
            <Button type="button" variant="line" size="sm" onClick={() => copyLink(link)}>
              <Icon name="link" className="size-4.5" />
              Copiar el enlace
            </Button>
            <Button asChild variant="line" size="sm">
              <a href={link}>
                <Icon name="eye" className="size-4.5" />
                Ver como estudiante
              </a>
            </Button>
          </>
        ) : null}
        {canManage ? (
          <>
            <Button type="button" variant="line" size="sm" onClick={copyEmails} disabled={shown.length === 0}>
              <Icon name="copy" className="size-4.5" />
              {`Copiar ${pluralize(shown.length, "correo", "correos")}`}
            </Button>
            <ExportLink eventId={eventId} />
          </>
        ) : null}
      </div>
      <p aria-live="polite" className={cn("empty:hidden", copied === COPY_FAILED || copied === LINK_FAILED ? "text-danger" : "text-success")}>
        {copied}
      </p>
      <PrivacyHint canManage={canManage} />
    </>
  );
}
