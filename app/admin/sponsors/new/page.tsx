import { createSponsor } from "@/interface/admin/sponsors/actions";

import { FormLayout, Panel } from "../../_components/form-layout";
import { SponsorForm } from "../_components/sponsor-form";

export default function NewSponsorPage() {
  return (
    <FormLayout
      backHref="/admin/sponsors"
      backLabel="Aliados"
      title="Agregar un aliado"
      description="El logo se agrega al guardar, y hace falta para publicar."
    >
      <Panel>
        <SponsorForm action={createSponsor} submitLabel="Guardar" />
      </Panel>
    </FormLayout>
  );
}
