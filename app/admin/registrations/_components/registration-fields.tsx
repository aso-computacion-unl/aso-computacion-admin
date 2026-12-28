import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import type { EventRegistrationMode } from "@/domain/event-registration";

import { Field, FieldError } from "../../_components/form-parts";

type Bound = { name: string; value: string; onChange: (event: { target: { value: string } }) => void };

interface RegistrationFieldsProps {
  mode: EventRegistrationMode;
  onModeChange: (mode: EventRegistrationMode) => void;
  /** `bind("registrationCapacity")` and `bind("registrationDeadline")` of the form that owns the values. */
  capacity: Bound;
  deadline: Bound;
  errors: Record<string, string | undefined>;
  /** The mode group's legend; the event editor names it under its own «Inscripción» heading. */
  legend?: string;
}

const MODE_OPTIONS = [
  { value: "unl", label: "Solo estudiantes UNL" },
  { value: "open", label: "Cualquier persona" },
] as const satisfies readonly { value: EventRegistrationMode; label: string }[];

/**
 * How people sign up, with an optional seat limit and deadline (Ecuador time): the settings of an event with registration.
 * Its own 12-column grid, spans by data type: the mode a full row, Cupos and Cierre share the next.
 */
export function RegistrationSettingsFields({ id, mode, onModeChange, capacity, deadline, errors, legend = "Inscripción" }: RegistrationFieldsProps & { id?: string }) {
  return (
    <div id={id} className="grid min-w-0 gap-4 @xl:col-span-12 @xl:grid-cols-12">
      <div className="grid min-w-0 content-start gap-1.5 @xl:col-span-12">
        <Segmented
          legend={legend}
          name="registrationMode"
          value={mode}
          options={MODE_OPTIONS}
          onChange={(value) => onModeChange(value as EventRegistrationMode)}
          aria-describedby={errors.registrationMode ? "registrationMode-error" : undefined}
          aria-invalid={errors.registrationMode ? true : undefined}
        />
        {errors.registrationMode ? <FieldError id="registrationMode-error">{errors.registrationMode}</FieldError> : null}
      </div>
      <Field label="Cupos" hint="Vacío es sin límite." error={errors.registrationCapacity} className="@xl:col-span-5">
        {(control) => <Input {...control} {...capacity} type="number" inputMode="numeric" min={1} max={5000} step={1} />}
      </Field>
      <Field label="Hasta cuándo se inscriben" hint="Hora de Ecuador. Vacío es hasta ese día." error={errors.registrationDeadline} className="@xl:col-span-7">
        {(control) => <Input {...control} {...deadline} type="datetime-local" />}
      </Field>
    </div>
  );
}
