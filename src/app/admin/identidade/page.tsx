import type { Metadata } from "next";
import { Suspense } from "react";
import { IdentityForm } from "@/components/admin/identity-form";
import { PageHeader } from "@/components/admin/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/dal";
import { getActiveEdition, getStoredSiteSettings } from "@/lib/queries";

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;
export const metadata: Metadata = { title: "Identidade visual" };

export default function IdentityPage() {
  return (
    <>
      <PageHeader title="Identidade visual" description="Título, cor, logotipo e ícone do site" />
      <Suspense fallback={<Skeleton className="h-60 w-full" />}>
        <Identity />
      </Suspense>
    </>
  );
}

async function Identity() {
  await requireAdmin("/admin/identidade");
  const [settings, edition] = await Promise.all([getStoredSiteSettings(), getActiveEdition()]);
  return <IdentityForm settings={settings} edition={edition} />;
}
