import { CalendarClockIcon, DownloadIcon, PresentationIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { setVotingStatus } from "@/actions/admin/editions";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CsvPreview } from "@/components/admin/csv-preview";
import { EditionsTable } from "@/components/admin/editions-table";
import { OpenVotingButton } from "@/components/admin/open-voting-button";
import { ResultsActions } from "@/components/admin/results-actions";
import { ResultsDialog } from "@/components/admin/results-dialog";
import { PageHeader } from "@/components/admin/page-header";
import { VotingDialog } from "@/components/admin/voting-dialog";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildResultsGroups,
  formatGeneratedAtLong,
  resultsFileName,
} from "@/lib/csv";
import { resultsState, resultsStateLabels } from "@/lib/admin-results";
import {
  hasSchedule,
  nextTransition,
  publishesWithClosing,
  scheduleSummary,
} from "@/lib/countdown";
import { requireAdmin } from "@/lib/dal";
import { editionTitle } from "@/lib/edition-title";
import { getLiveRevealAsAdmin,
  getResultsAsAdmin, listEditions, type EditionListItem } from "@/lib/queries";
import type { VotingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;

const statuses: Record<
  VotingStatus,
  { title: string; help: string; dot: string }
> = {
  draft: {
    title: "Votação em rascunho",
    help: "O público vê que a votação ainda não começou.",
    dot: "bg-muted-foreground",
  },
  open: {
    title: "Votação aberta",
    help: "Votos liberados. Os resultados só aparecem para admins.",
    dot: "bg-chart-4",
  },
  closed: {
    title: "Votação encerrada",
    help: "Sem novos votos. Os resultados são públicos.",
    dot: "bg-chart-2",
  },
};

export default function AdminPage() {
  return (
    <Suspense fallback={<Skeleton className="h-60 w-full" />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  await requireAdmin("/admin");
  const [editions, results, live] = await Promise.all([
    listEditions(),
    getResultsAsAdmin(),
    getLiveRevealAsAdmin(),
  ]);
  const edition = editions.find((item) => item.isActive);
  // Gerado no servidor (não no cliente) para evitar divergência de hidratação.
  const generatedAt = new Date();

  const serverNow = editions[0]?.serverNow;
  const autoRefresh = serverNow && (
    <AutoRefresh target={nextTransition(editions, Date.parse(serverNow))} serverNow={serverNow} />
  );

  if (!edition) {
    return (
      <>
        <PageHeader title="Visão geral" />
        {autoRefresh}
        <p>Nenhuma edição ativa. Crie ou ative uma edição abaixo.</p>
        <EditionsTable editions={editions} />
      </>
    );
  }

  const name = editionTitle(edition.name, edition.year);
  const stats = [
    { label: "Categorias", value: edition.categoryCount },
    {
      label: "Indicações",
      value:
        results?.categories.reduce(
          (sum, category) => sum + category.rows.length,
          0,
        ) ?? 0,
    },
    { label: "Votos", value: edition.voteCount },
  ];

  return (
    <>
      {autoRefresh}
      <PageHeader title="Visão geral">
        <div className="flex flex-wrap gap-2.5">
          {results && (
            // Para o cliente vão só as linhas de texto da planilha.
            <CsvPreview
              fileName={resultsFileName(results.edition)}
              groups={buildResultsGroups(
                results.edition,
                results.categories,
                generatedAt,
              )}
              status={results.edition.votingStatus}
            />
          )}
          {/* <a>, não <Link>: é um download, não uma navegação. */}
          <a
            href="/api/admin/export"
            download
            className={buttonVariants({ variant: "outline", size: "xl" })}
          >
            <DownloadIcon aria-hidden />
            Exportar CSV
          </a>
        </div>
      </PageHeader>

      <VotingCard
        edition={edition}
        name={name}
        results={results}
        generatedAt={formatGeneratedAtLong(generatedAt)}
        live={live}
      />

      <dl className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4 max-sm:grid-cols-3 max-sm:gap-2.5">
        {stats.map(({ label, value }) => (
          <div key={label} className="rounded-xl bg-card p-4.5 max-sm:p-3">
            <dt className="text-muted-foreground max-sm:text-[13px]">
              {label}
            </dt>
            <dd className="mt-1.5 text-[2.125rem] leading-tight font-black text-primary max-sm:text-[1.625rem]">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <EditionsTable editions={editions} />
    </>
  );
}

function VotingCard({
  edition,
  name,
  results,
  generatedAt,
  live,
}: {
  edition: EditionListItem;
  /** Revelação ao vivo em andamento. */
  live: Awaited<ReturnType<typeof getLiveRevealAsAdmin>>;
  /** Nome e ano da edição ativa. */
  name: string;
  generatedAt: string;
  results: Awaited<ReturnType<typeof getResultsAsAdmin>>;
}) {
  const status = edition.votingStatus;
  const { title, help, dot } = statuses[status];
  const summary = scheduleSummary(edition, new Date(edition.serverNow));
  const change = (value: VotingStatus) =>
    setVotingStatus.bind(null, edition.id, value);

  return (
    <section className="flex flex-wrap items-center justify-between gap-5 rounded-xl bg-card p-6 max-sm:flex-col max-sm:items-stretch">
      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 className="text-[1.375rem] leading-tight font-black">{name}</h2>
          <span className="inline-flex items-center gap-2 rounded-full border bg-secondary py-1 pr-3 pl-2.5 text-sm font-bold">
            <span
              aria-hidden
              className={cn("size-3 shrink-0 rounded-full", dot)}
            />
            {title}
          </span>
          {status === "closed" && (
            <span className="rounded-full border border-primary/60 px-3 py-1 text-sm font-bold">
              {resultsStateLabels[resultsState(edition)]}
            </span>
          )}
          {live && (
            <span className="rounded-full bg-primary px-3 py-1 text-sm font-bold text-primary-foreground">
              Revelação ao vivo: {live.revealed} de {live.total}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-muted-foreground">
          {live
            ? "Sem novos votos. O público vê só os vencedores já revelados."
            : status === "closed" && !edition.resultsPublic
              ? "Sem novos votos. Os resultados só aparecem para admins."
              : help}
        </p>
        {summary && (
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 max-sm:flex-col max-sm:items-start max-sm:gap-x-0">
            <p className="flex items-center gap-1.5 font-bold">
              <CalendarClockIcon aria-hidden className="size-4 shrink-0 text-primary" />
              {/* Duas frases: a segunda também termina com ponto. */}
              {summary.includes(". ") ? `${summary}.` : summary}
            </p>
            {hasSchedule(edition) && (
              <VotingDialog
                key={`change-${status}`}
                edition={edition}
                change
                className="sm:text-base max-sm:-mt-3 max-sm:-mb-2 max-sm:ml-3.5"
              />
            )}
          </div>
        )}
        {publishesWithClosing(edition) && (
          <p className="mt-1 text-sm text-muted-foreground">Resultados ocultos até essa data</p>
        )}
        {results && (
          <ResultsDialog
            results={results}
            status={status}
            generatedAt={generatedAt}
          />
        )}
      </div>
      <div
        role="group"
        aria-label="Status da votação"
        className="flex flex-wrap gap-2.5 max-sm:flex-col"
      >
        {status !== "draft" && (
          <ConfirmAction
            key="draft"
            label="Voltar a rascunho"
            title="Voltar a votação para rascunho?"
            description={
              status === "open"
                ? "A votação sai do ar e ninguém mais consegue votar. Os votos são mantidos. O agendamento e o que foi definido para a publicação dos resultados são apagados."
                : "Os resultados deixam de ser públicos e o público vê que a votação ainda não começou. Os votos são mantidos. O que foi definido para a publicação dos resultados é apagado."
            }
            variant="outline"
            size="xl"
            triggerClassName="max-sm:min-h-11 max-sm:w-full"
            action={change("draft")}
          />
        )}
        {status === "closed" ? (
          <OpenVotingButton
            key="open"
            edition={edition}
            variant="outline"
            className="max-sm:min-h-11 max-sm:w-full"
            label="Reabrir votação"
          />
        ) : (
          // A chave fecha o diálogo se o status virar sozinho.
          <VotingDialog
            key={status}
            edition={edition}
            className={cn(
              "font-black max-sm:min-h-11 max-sm:w-full",
              status === "open" && "bg-chart-2 hover:bg-chart-2/80",
            )}
          />
        )}
        {status === "closed" && <ResultsActions key="results" edition={edition} live={live !== null} />}
        {status === "closed" && (
          <Link
            key="ceremony"
            href="/cerimonia"
            className={buttonVariants({
              variant: "outline",
              size: "xl",
              className: "max-sm:min-h-11 max-sm:w-full",
            })}
          >
            <PresentationIcon aria-hidden />
            Modo cerimônia
          </Link>
        )}
      </div>
    </section>
  );
}
