import { requirePageSession } from "@/interface/auth/require-page-session";

import { FormLayout } from "../../../_components/form-layout";
import { CategoryForm } from "../_components/category-form";

// Reads the session on every request.
export const dynamic = "force-dynamic";

export default async function NewForumCategoryPage() {
  await requirePageSession("ADMIN");

  return (
    <FormLayout backHref="/admin/foro/categorias" backLabel="Categorías" title="Agregar una categoría">
      <CategoryForm mode="create" />
    </FormLayout>
  );
}
