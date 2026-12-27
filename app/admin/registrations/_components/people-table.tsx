"use client";

import { useId, useState } from "react";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { getAdminEventRegistrations } from "@/interface/admin/event-registrations/registrations-admin-read";
import { pluralize } from "@/interface/admin/publication-summary";
import { cn } from "@/lib/utils";

import { RegistrationDeleteButton } from "./registration-delete-button";
import { formatWhen, MODE_LABELS } from "./registration-format";

type Registration = NonNullable<Awaited<ReturnType<typeof getAdminEventRegistrations>>>["registrations"][number];

const COPY_FAILED = "No se pudieron copiar los correos. Cópielos de la tabla o exporte el CSV.";

/** Lowercase and without accents, so «jose» finds «José». */
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** What the role may do with the personal data: shown over the people, and over an empty list too. */
export function PrivacyHint({ canManage }: { canManage: boolean }) {
  return (
    <p className="mt-3 text-[0.8125rem] leading-[1.4] text-mist">
      Datos personales: úselos solo para organizar el evento.{canManage ? "" : " Solo un administrador puede exportar o eliminar."}
    </p>
  );
}

/** ADMIN only: the CSV of the event's people, offered even before anyone registers, as it always was. */
export function ExportLink({ eventId }: { eventId: string }) {
  return (
    <Button asChild variant="line">
      <a href={`/admin/events/${eventId}/registrations/export`} download>
        <Icon name="down" className="size-4" />
        Exportar CSV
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
}

/**
 * The people of one event: a search over name and email, the admin's copy and export, and the table. Its columns
 * follow how the people registered: a UNL account brings only a name and an email, so those events show no empty
 * open-form columns.
 */
export function PeopleTable({ eventId, title, registrations, canManage }: PeopleTableProps) {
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

  return (
    <>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="relative w-full sm:w-88">
          <label htmlFor={searchId} className="sr-only">
            Buscar por nombre o correo
          </label>
          <Icon name="search" className="pointer-events-none absolute top-3 left-3.5 size-4 text-mist" />
          <Input id={searchId} type="search" placeholder="Buscar por nombre o correo" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-10" />
        </div>
        {canManage ? (
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <Button type="button" variant="line" onClick={copyEmails} disabled={shown.length === 0}>
              <Icon name="copy" className="size-4" />
              {`Copiar ${pluralize(shown.length, "correo", "correos")}`}
            </Button>
            <ExportLink eventId={eventId} />
          </div>
        ) : null}
      </div>
      <p aria-live="polite" className={cn("mt-2 text-sm empty:hidden", copied === COPY_FAILED && "text-error")}>
        {copied}
      </p>

      <PrivacyHint canManage={canManage} />

      {shown.length === 0 ? (
        <p role="status" className="mt-3 text-sm text-mist">{`Nadie coincide con «${query.trim()}».`}</p>
      ) : (
        // `relative` keeps the screen-reader-only text inside the scroll area instead of widening the page.
        <section className="relative mt-3 overflow-x-auto" aria-label="Lista de inscripciones">
          <table className={cn("w-full border-collapse text-left text-sm", openForm && "min-w-208")}>
            <caption className="sr-only">Inscripciones de {title}</caption>
            <thead>
              <tr className="border-b border-border text-mist">
                <th scope="col" className="pt-1 pr-4 pb-2.5 font-semibold whitespace-nowrap">Nombre</th>
                <th scope="col" className="pt-1 pr-4 pb-2.5 font-semibold whitespace-nowrap">{openForm ? "Correo" : "Correo UNL"}</th>
                {mixed ? <th scope="col" className="pt-1 pr-4 pb-2.5 font-semibold whitespace-nowrap">Forma</th> : null}
                {openForm ? (
                  <>
                    <th scope="col" className="pt-1 pr-4 pb-2.5 font-semibold whitespace-nowrap">Institución</th>
                    <th scope="col" className="pt-1 pr-4 pb-2.5 font-semibold whitespace-nowrap">Carrera</th>
                    <th scope="col" className="pt-1 pr-4 pb-2.5 font-semibold whitespace-nowrap">Ciclo</th>
                  </>
                ) : null}
                <th scope="col" className="pt-1 pr-4 pb-2.5 font-semibold whitespace-nowrap">Inscrito</th>
                {canManage ? <th scope="col" className="pt-1 pb-2.5 text-right font-semibold"><span className="sr-only">Acciones</span></th> : null}
              </tr>
            </thead>
            <tbody>
              {shown.map((person) => (
                <tr key={person.id} className="border-b border-sky/18 last:border-b-0">
                  <th scope="row" className="py-3 pr-4 font-semibold wrap-anywhere">{person.name}</th>
                  <td className="py-3 pr-4 font-mono text-[0.8125rem] wrap-anywhere">{person.email}</td>
                  {mixed ? <td className="py-3 pr-4">{MODE_LABELS[person.mode]}</td> : null}
                  {openForm ? (
                    <>
                      <td className="py-3 pr-4 wrap-anywhere">{person.institution ?? "—"}</td>
                      <td className="py-3 pr-4 wrap-anywhere">{person.career ?? "—"}</td>
                      <td className="py-3 pr-4">{person.semester ?? "—"}</td>
                    </>
                  ) : null}
                  <td className="py-3 pr-4 whitespace-nowrap tabular-nums">{formatWhen(person.createdAt)}</td>
                  {canManage ? (
                    <td className="py-3 text-right">
                      <RegistrationDeleteButton eventId={eventId} registrationId={person.id} name={person.name} />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
