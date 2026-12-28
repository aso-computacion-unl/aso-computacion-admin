import { createCommand } from "@/interface/admin/commands/actions";

import { FormLayout } from "../../_components/form-layout";
import { CommandForm } from "../_components/command-form";

export default function NewCommandPage() {
  return (
    <FormLayout
      backHref="/admin/commands"
      backLabel="Comandos"
      title="Agregar un comando"
    >
      <CommandForm action={createCommand} submitLabel="Guardar" />
    </FormLayout>
  );
}
