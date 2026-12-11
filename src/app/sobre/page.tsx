import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AboutPageView } from "@/components/about/about-page-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicAbout, getSiteSettings } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const about = await getPublicAbout();
  return { title: about ? `Sobre ${about.displayName}` : "Sobre" };
}

export default function AboutPage() {
  return (
    <main className="flex w-full flex-1 flex-col">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AboutContent />
      </Suspense>
    </main>
  );
}

async function AboutContent() {
  const [about, { siteName }] = await Promise.all([getPublicAbout(), getSiteSettings()]);
  if (!about) notFound();
  return <AboutPageView about={about} siteName={siteName} />;
}
