import { createEvent } from "@/interface/admin/events/actions";

import { FormLayout } from "../../_components/form-layout";
import { EventForm } from "../_components/event-form";

export default function NewEventPage() {
  return (
    <FormLayout backHref="/admin/events" backLabel="Actividades" title="Crear una actividad">
      <EventForm action={createEvent} />
    </FormLayout>
  );
}
