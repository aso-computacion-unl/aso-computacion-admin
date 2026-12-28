import { createNewsItem } from "@/interface/admin/news/actions";

import { FormLayout } from "../../_components/form-layout";
import { NewsForm } from "../_components/news-form";

export default function NewNewsPage() {
  return (
    <FormLayout backHref="/admin/news" backLabel="Novedades" title="Escribir una novedad">
      <NewsForm action={createNewsItem} submitLabel="Guardar" />
    </FormLayout>
  );
}
