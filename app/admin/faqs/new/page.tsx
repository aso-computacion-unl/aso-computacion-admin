import { createFaq } from "@/interface/admin/faqs/actions";

import { FormLayout } from "../../_components/form-layout";
import { FaqForm } from "../_components/faq-form";

export default function NewFaqPage() {
  return (
    <FormLayout backHref="/admin/faqs" backLabel="Preguntas" title="Agregar una pregunta">
      <FaqForm action={createFaq} submitLabel="Guardar" />
    </FormLayout>
  );
}
