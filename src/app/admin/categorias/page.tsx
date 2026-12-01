import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CategoryFormDialog } from "@/components/admin/category-form-dialog";
import { PageHeader } from "@/components/admin/page-header";
import { SortableCategoryList } from "@/components/admin/sortable-category-list";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/dal";
import { getActiveEdition, listCategories } from "@/lib/queries";

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;
export const metadata: Metadata = { title: "Categorias" };

export default function CategoriesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-40 w-full" />}>
      <CategoryList />
    </Suspense>
  );
}

async function CategoryList() {
  await requireAdmin("/admin/categorias");
  const edition = await getActiveEdition();

  if (!edition) {
    return (
      <>
        <PageHeader title="Categorias" />
        <p>
          Nenhuma edição ativa.{" "}
          <Link href="/admin" className="underline">
            Crie ou ative uma edição
          </Link>
          .
        </p>
      </>
    );
  }

  const categories = await listCategories();

  return (
    <>
      <PageHeader
        title="Categorias"
        description={`Edição ativa: ${edition.name} (${edition.year}) · Arraste para mudar a ordem`}
      >
        <CategoryFormDialog tone={categories.length} />
      </PageHeader>

      {categories.length === 0 && <p>Nenhuma categoria cadastrada.</p>}

      <SortableCategoryList categories={categories} />
    </>
  );
}
