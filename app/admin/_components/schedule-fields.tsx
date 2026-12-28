import { Input } from "@/components/ui/input";

import { Field } from "./form-parts";

interface ScheduleFieldsProps {
  /** `bind("publishAt")` and `bind("unpublishAt")` of the form that owns the values. */
  publishAt: { name: string; value: string; onChange: (event: { target: { value: string } }) => void };
  unpublishAt: { name: string; value: string; onChange: (event: { target: { value: string } }) => void };
  errors: Record<string, string | undefined>;
}

/** The two optional ends of a publish window. Times are Ecuador time (America/Guayaquil, UTC-5), the same for every editor. */
export function ScheduleFields({ publishAt, unpublishAt, errors }: ScheduleFieldsProps) {
  return (
    <>
      <Field label="Publicar el" hint="Hora de Ecuador. Vacío es de inmediato." error={errors.publishAt}>
        {(control) => <Input {...control} {...publishAt} type="datetime-local" />}
      </Field>
      <Field label="Retirar el" hint="Vacío es sin fecha de retiro." error={errors.unpublishAt}>
        {(control) => <Input {...control} {...unpublishAt} type="datetime-local" />}
      </Field>
    </>
  );
}
