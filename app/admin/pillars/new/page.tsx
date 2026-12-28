import { createPillar } from "@/interface/admin/pillars/actions";

import { FormLayout, Panel } from "../../_components/form-layout";
import { PillarForm } from "../_components/pillar-form";

export default function NewPillarPage() {
  return (
    <FormLayout
      backHref="/admin/pillars"
      backLabel="Qué hacemos"
      title="Agregar una idea"
      description="La imagen se agrega al guardarla."
    >
      <Panel>
        <PillarForm action={createPillar} submitLabel="Guardar" />
      </Panel>
    </FormLayout>
  );
}
