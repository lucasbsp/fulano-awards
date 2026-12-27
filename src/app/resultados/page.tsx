import type { Metadata } from "next";
import { Suspense } from "react";
import { CtaLink } from "@/components/about/about-parts";
import { NoticeBox } from "@/components/awards/awards-hero";
import { Countdown } from "@/components/awards/countdown";
import { CategoryResults } from "@/components/results/category-results";
import { LiveRefresh } from "@/components/results/live-refresh";
import { LiveCeremony } from "@/components/results/live-results";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/dal";
import { editionTitle } from "@/lib/edition-title";
import { getPublicAbout, getResultsForViewer } from "@/lib/queries";
import { lockedMessage, previewNotice } from "@/lib/results-view";
import type { EditionDTO } from "@/lib/types";

export const metadata: Metadata = { title: "Resultados" };

// Cada atualização é uma execução na Vercel e consultas no Neon. Ao vivo o atraso
// aparece; na espera (que pode durar dias) ela é mais lenta e tem prazo.
const LIVE_INTERVAL = 5_000;
const WAITING_INTERVAL = 15_000;
const WAITING_LIMIT = 60 * 60_000;

export default function ResultsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="font-heading text-[1.75rem] leading-tight font-black max-sm:text-center">Resultados</h1>
      <Suspense fallback={<Skeleton className="h-60 w-full" />}>
        <ResultsContent />
      </Suspense>
    </main>
  );
}

async function ResultsContent() {
  const viewer = await getViewer();
  const isAdmin = viewer?.isAdmin ?? false;
  // A consulta de votos só roda para o visitante quando os resultados são públicos.
  const results = await getResultsForViewer(isAdmin);
  if (!results) return <p>Nenhuma edição ativa.</p>;

  if (results.locked && results.reason === "live") {
    return (
      <>
        <LiveRefresh interval={LIVE_INTERVAL} />
        <p className="text-muted-foreground max-sm:text-center">
          {editionTitle(results.edition.name, results.edition.year)}
        </p>
        <LiveCeremony live={results.live} />
      </>
    );
  }
  if (results.locked) {
    return (
      <>
        {/* Encerrada: a cerimônia ou a publicação podem começar a qualquer momento. */}
        {results.reason !== "not-closed" && (
          <LiveRefresh interval={WAITING_INTERVAL} limit={WAITING_LIMIT} />
        )}
        <Locked reason={results.reason} edition={results.edition} />
      </>
    );
  }

  const about = await getPublicAbout();
  const preview = previewNotice(results.edition);

  return (
    <>
      <p className="text-muted-foreground max-sm:text-center">
        {editionTitle(results.edition.name, results.edition.year)}
      </p>
      {preview && (
        <p role="status" className="rounded-lg border bg-muted p-3">
          {preview}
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

/** Visitante antes da publicação: só a mensagem e, se agendada, a contagem. */
function Locked({
  reason,
  edition,
}: {
  reason: "not-closed" | "scheduled" | "hidden";
  edition: EditionDTO;
}) {
  const text = lockedMessage(reason, edition);
  const mode = edition.countdownMode;
  if (reason !== "scheduled" || mode === "none") return <p className="max-sm:text-center">{text}</p>;

  const countdown = <Countdown edition={edition} slot={mode} />;
  // Caixa dourada: a mensagem vai dentro dela, como na home.
  if (mode === "box") {
    return (
      <NoticeBox>
        <p className="text-center text-balance">{text}</p>
        {countdown}
      </NoticeBox>
    );
  }
  return (
    <div>
      <p className="max-sm:text-center">{text}</p>
      {countdown}
    </div>
  );
}
