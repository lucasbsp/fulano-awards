import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { PrivacyForm } from "@/components/admin/privacy-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/dal";
import { getStoredPrivacySettings } from "@/lib/queries";

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;
export const metadata: Metadata = { title: "Privacidade" };

export default function PrivacyAdminPage() {
  return (
    <>
      <PageHeader title="Privacidade" description="Contato e texto da política de privacidade" />
      <Suspense fallback={<Skeleton className="h-60 w-full" />}>
        <Privacy />
      </Suspense>
    </>
  );
}

async function Privacy() {
  await requireAdmin("/admin/privacidade");
  const settings = await getStoredPrivacySettings();
  if (!settings) return <p role="alert">Falta aplicar a atualização do banco (migration).</p>;
  return <PrivacyForm settings={settings} />;
}
