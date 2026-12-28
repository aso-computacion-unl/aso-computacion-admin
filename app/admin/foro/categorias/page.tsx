import Link from "next/link";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getAdminForumCategories } from "@/interface/admin/forum/forum-admin-read";
import { getAdminForumReports } from "@/interface/admin/forum/forum-moderation-read";
import { pluralize } from "@/interface/admin/publication-summary";
import { requirePageSession } from "@/interface/auth/require-page-session";

import { AreaHead } from "../../_components/area-tabs";
import { EmptyState } from "../../_components/empty-state";
import { CategoryDeleteButton } from "./_components/category-delete-button";

// Reads mutable data on every request.
export const dynamic = "force-dynamic";

const PATH = "/admin/foro/categorias";

export default async function AdminForumCategoriesPage() {
  const { role } = await requirePageSession("ADMIN");
  const [categories, waiting] = await Promise.all([getAdminForumCategories(), getAdminForumReports({ status: "open", page: 1 })]);

  return (
    <div className="ad-page">
      <AreaHead
        area="foro"
        current={PATH}
        role={role}
        waiting={waiting.total}
        action={
          <Button asChild>
            <Link href={`${PATH}/new`}>
              <Icon name="plus" />
              Agregar una categoría
            </Link>
          </Button>
        }
      />
      <section className="ad-sheet">
        {categories.length === 0 ? (
          <EmptyState icon="msg">Sin categorías nadie puede preguntar. Agrega la primera.</EmptyState>
        ) : (
          <ol aria-label="Categorías del foro, en el orden en que se muestran" className="ad-rows">
            {categories.map((category) => {
              const editHref = `${PATH}/${category.id}/edit`;

              return (
                <li key={category.id} data-slot="list-row" className="ad-row">
                  <div className="ad-name lg:basis-0">
                    <h2>
                      <Link href={editHref} className="underline-offset-4 hover:underline">
                        {category.name}
                      </Link>
                    </h2>
                    <p>{pluralize(category.threadCount, "pregunta", "preguntas")}</p>
                  </div>
                  <p className="min-w-0 flex-[1.6] wrap-anywhere text-muted-foreground max-lg:hidden">{category.description}</p>
                  <div className="ad-tools lg:min-w-36">
                    <Button asChild variant="line" size="sm">
                      <Link href={editHref} aria-label={`Editar: ${category.name}`}>
                        Editar
                      </Link>
                    </Button>
                    {category.threadCount === 0 ? <CategoryDeleteButton id={category.id} name={category.name} /> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
