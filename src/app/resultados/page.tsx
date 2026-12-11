import type { Metadata } from "next";
import { Suspense } from "react";
import { CtaLink } from "@/components/about/about-parts";
import { CategoryResults } from "@/components/results/category-results";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/dal";
import { getActiveEdition, getPublicAbout, getResults } from "@/lib/queries";

export const metadata: Metadata = { title: "Resultados" };

export default function ResultsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="font-heading text-[1.75rem] leading-tight font-black">Resultados</h1>
      <Suspense fallback={<Skeleton className="h-60 w-full" />}>
        <ResultsContent />
      </Suspense>
    </main>
  );
}

async function ResultsContent() {
  const viewer = await getViewer();
  const isAdmin = viewer?.isAdmin ?? false;
  const edition = await getActiveEdition();

  if (!edition) return <p>Nenhuma edição ativa.</p>;

  // Antes do encerramento os votos nem são consultados para quem não é admin.
  if (edition.votingStatus !== "closed" && !isAdmin) {
    return (
      <p>
        {edition.votingStatus === "draft"
          ? "A votação ainda não começou."
          : "Os resultados serão publicados quando a votação encerrar."}
      </p>
    );
  }

  const results = await getResults();
  if (!results) return <p>Nenhuma edição ativa.</p>;

  const about = await getPublicAbout();

  return (
    <>
      <p className="text-muted-foreground">
        {results.edition.name} ({results.edition.year})
      </p>
      {results.edition.votingStatus !== "closed" && (
        <p role="status" className="rounded-lg border bg-muted p-3">
          Prévia visível só para administradores: a votação não foi encerrada.
        </p>
      )}
      {isAdmin && (
        // <a>, não <Link>: é um download, não uma navegação.
        <a
          href="/api/admin/export"
          download
          className={buttonVariants({ variant: "outline", className: "self-start max-sm:h-11" })}
        >
          Exportar CSV
        </a>
      )}
      {results.categories.length === 0 && <p>Nenhuma categoria cadastrada.</p>}
      {results.categories.map((category) => (
        <CategoryResults key={category.categoryId} category={category} />
      ))}
      {about && (
        <section className="flex flex-col gap-4 rounded-lg border-4 border-primary px-4.5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6">
          <p className="text-lg font-bold text-primary uppercase max-sm:text-center sm:text-xl">
            Gostou? Conheça o trabalho de {about.displayName}.
          </p>
          <CtaLink href="/sobre" className="max-sm:w-full">
            Conhecer o trabalho
          </CtaLink>
        </section>
      )}
    </>
  );
}
