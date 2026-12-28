import Link from "next/link";
import { notFound } from "next/navigation";

import { EVENT_PHOTO_MIN_WIDTH } from "@/application";
import { Button } from "@/components/ui/button";
import { updateEvent } from "@/interface/admin/events/actions";
import { CREATED_FLAG, PHOTOS_SECTION_ID } from "@/interface/admin/events/created-flag";
import { eventToFormValues } from "@/interface/admin/events/event-form-values";
import { getAdminEvent } from "@/interface/admin/events/events-admin-read";

import { recordStatus } from "../../../_components/page-header";
import { EditorColumns } from "../../../_components/editor-split";
import { FormLayout, Panel } from "../../../_components/form-layout";
import { SectionJumps } from "../../../_components/section-jumps";
import { SectionTitle } from "../../../_components/section-title";
import { formatWhen } from "../../../registrations/_components/registration-format";
import { EventCreatedArrival } from "../../_components/event-created-arrival";
import { EventForm } from "../../_components/event-form";
import { registrationText } from "../../_components/event-preview";
import { PhotoGallery } from "../../_components/photo-gallery";

export const dynamic = "force-dynamic";

interface EditEventPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [CREATED_FLAG]?: string | string[] }>;
}

export default async function EditEventPage({ params, searchParams }: EditEventPageProps) {
  const { id } = await params;
  const justCreated = (await searchParams)[CREATED_FLAG] === "1";
  const event = await getAdminEvent(id);

  if (!event) notFound();

  const takesRegistrations = event.registrationMode !== "none";
  const manageRegistrationHref = `/admin/registrations/${id}/edit`;
  const registration =
    event.registrationMode === "none"
      ? undefined
      : {
          mode: event.registrationMode,
          capacity: event.registrationCapacity,
          closes: event.registrationDeadline ? formatWhen(event.registrationDeadline) : null,
        };
  // The sections sit under the phone's top bar when a jump lands on them.
  const anchor = "scroll-mt-18 lg:scroll-mt-5";

  return (
    <FormLayout
      backHref="/admin/events"
      backLabel="Actividades"
      title={event.title}
      status={recordStatus(event.isPublished, "f")}
    >
      {justCreated ? <EventCreatedArrival /> : null}
      <SectionJumps
        label="Partes de la actividad"
        items={[
          { href: "#datos", label: "Datos" },
          { href: `#${PHOTOS_SECTION_ID}`, label: `Fotos (${event.photos.length})` },
          ...(takesRegistrations ? [{ href: "#inscripciones" as const, label: "Inscripción" }] : []),
        ]}
      />
      {/* The page owns the two columns (08): Fotos has forms of its own, which cannot nest in the event's, so it sits
          beside the form in the content column, with Inscripción under it; only Publicación and its button stay in the
          sticky side column, so it fits a 768px-tall screen. */}
      <EditorColumns
        id="datos"
        content={
          <>
            <div id={PHOTOS_SECTION_ID} className={anchor}>
              <PhotoGallery
                eventId={id}
                minWidth={EVENT_PHOTO_MIN_WIDTH}
                photos={event.photos.map(({ id: photoId, url, alt, width, height }) => ({ id: photoId, url, alt, width, height }))}
              />
            </div>
            <Panel id="inscripciones" aria-labelledby="inscripciones-heading" className={`${anchor} grid gap-3`}>
              <SectionTitle id="inscripciones-heading">¿Hay que inscribirse?</SectionTitle>
              {/* S2: the kind is fixed at creation, so it is shown, never edited; read from the stored mode, not the form values. */}
              <p className="wrap-anywhere">{registration ? registrationText(registration) : "No, entrada libre."}</p>
              {registration ? (
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="line" size="sm">
                    <Link href={manageRegistrationHref}>Cambiar cupos y cierre</Link>
                  </Button>
                  <Button asChild variant="quiet" size="sm">
                    <Link href={`/admin/events/${id}/registrations`}>Ver inscritos</Link>
                  </Button>
                </div>
              ) : null}
            </Panel>
          </>
        }
      >
        <EventForm
          action={updateEvent.bind(null, id)}
          autosave
          initialValues={eventToFormValues(event)}
          version={event.updatedAt.toISOString()}
          registrationHref={takesRegistrations ? manageRegistrationHref : undefined}
          registration={registration}
        />
      </EditorColumns>
    </FormLayout>
  );
}
