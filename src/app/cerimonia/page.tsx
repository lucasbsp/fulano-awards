import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Ceremony } from "@/components/ceremony/ceremony";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_PRIMARY_COLOR, editionTones } from "@/lib/colors";
import { requireAdmin } from "@/lib/dal";
import { getCeremonyAsAdmin, getSiteSettings } from "@/lib/queries";

export const metadata: Metadata = { title: "Noite da premiação", robots: { index: false } };

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;

export default function CeremonyPage() {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<Skeleton className="m-6 h-60" />}>
        <CeremonyContent />
      </Suspense>
    </main>
  );
}

async function CeremonyContent() {
  await requireAdmin("/cerimonia");
  const [data, site] = await Promise.all([getCeremonyAsAdmin(), getSiteSettings()]);
  if (!data) redirect("/admin");

  const tones = editionTones(data.accentColor ?? site.primaryColor ?? DEFAULT_PRIMARY_COLOR);
  return <Ceremony data={data} logoUrl={site.logoUrl} siteName={site.siteName} tones={tones} />;
}
