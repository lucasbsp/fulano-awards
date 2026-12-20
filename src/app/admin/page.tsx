import { CalendarClockIcon, DownloadIcon } from "lucide-react";
import { Suspense } from "react";
import { setVotingStatus } from "@/actions/admin/editions";
import { ActionButton } from "@/components/admin/action-button";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CsvPreview } from "@/components/admin/csv-preview";
import { EditionsTable } from "@/components/admin/editions-table";
import { OpenVotingButton } from "@/components/admin/open-voting-button";
import { ScheduleDialog } from "@/components/admin/schedule-dialog";
import { ResultsDialog } from "@/components/admin/results-dialog";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildResultsGroups,
  formatGeneratedAtLong,
  resultsFileName,
} from "@/lib/csv";
import { scheduleSummary } from "@/lib/countdown";
import { requireAdmin } from "@/lib/dal";
import { getResults, listEditions, type EditionListItem } from "@/lib/queries";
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
  const [editions, results] = await Promise.all([listEditions(), getResults()]);
  const edition = editions.find((item) => item.isActive);
  // Gerado no servidor (não no cliente) para evitar divergência de hidratação.
  const generatedAt = new Date();

  if (!edition) {
    return (
      <>
        <PageHeader title="Visão geral" />
        <p>Nenhuma edição ativa. Crie ou ative uma edição abaixo.</p>
        <EditionsTable editions={editions} />
      </>
    );
  }

  const name = edition.name.trim().endsWith(String(edition.year))
    ? edition.name
    : `${edition.name} ${edition.year}`;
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
}: {
  edition: EditionListItem;
  /** Nome e ano da edição ativa. */
  name: string;
  generatedAt: string;
  results: Awaited<ReturnType<typeof getResults>>;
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
        </div>
        <p className="mt-1.5 text-muted-foreground">{help}</p>
        {summary && (
          <p className="mt-1 flex items-center gap-1.5 font-bold">
            <CalendarClockIcon aria-hidden className="size-4 shrink-0 text-primary" />
            {summary}
          </p>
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
          <ActionButton
            key="draft"
            variant="outline"
            size="xl"
            className="max-sm:min-h-11 max-sm:w-full"
            action={change("draft")}
          >
            Voltar a rascunho
          </ActionButton>
        )}
        {status !== "open" && (
          <OpenVotingButton
            key="open"
            editionId={edition.id}
            variant={status === "draft" ? "default" : "outline"}
            className="max-sm:min-h-11 max-sm:w-full"
            label={status === "draft" ? "Abrir votação" : "Reabrir votação"}
          />
        )}
        <ScheduleDialog
          key="schedule"
          edition={edition}
          triggerVariant="outline"
          triggerClassName="max-sm:min-h-11 max-sm:w-full"
        />
        {/* Encerrar publica os resultados: pede confirmação. Só vale para votação aberta. */}
        {status === "open" && (
          <ConfirmAction
            key="closed"
            label="Encerrar votação"
            title="Encerrar a votação?"
            description="Os resultados ficarão visíveis para todo mundo."
            confirmLabel="Encerrar"
            variant="default"
            size="xl"
            triggerClassName="bg-chart-2 font-black hover:bg-chart-2/80 max-sm:min-h-11 max-sm:w-full"
            action={change("closed")}
          />
        )}
      </div>
    </section>
  );
}
