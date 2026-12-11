import type { Metadata } from "next";
import { Suspense } from "react";
import { AboutForm } from "@/components/admin/about-form";
import { PageHeader } from "@/components/admin/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/dal";
import { getSiteSettings, getStoredAboutSettings } from "@/lib/queries";

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;
export const metadata: Metadata = { title: "Sobre" };

export default function AboutAdminPage() {
  return (
    <>
      <PageHeader
        title="Sobre"
        description="Divulgue o seu trabalho no site: quem você é, onde te encontrar e o que você faz"
      />
      <Suspense fallback={<Skeleton className="h-60 w-full" />}>
        <About />
      </Suspense>
    </>
  );
}

async function About() {
  await requireAdmin("/admin/sobre");
  const [settings, { siteName }] = await Promise.all([
    getStoredAboutSettings(),
    getSiteSettings(),
  ]);
  if (!settings) return <p role="alert">Falta aplicar a atualização do banco (migration).</p>;
  return <AboutForm settings={settings} siteName={siteName} />;
}
