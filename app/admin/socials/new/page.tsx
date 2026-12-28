import { createSocialLink } from "@/interface/admin/socials/actions";

import { FormLayout } from "../../_components/form-layout";
import { SocialForm } from "../_components/social-form";

export default function NewSocialLinkPage() {
  return (
    <FormLayout
      backHref="/admin/socials"
      backLabel="Redes"
      title="Agregar una red"
    >
      <SocialForm action={createSocialLink} submitLabel="Guardar" />
    </FormLayout>
  );
}
