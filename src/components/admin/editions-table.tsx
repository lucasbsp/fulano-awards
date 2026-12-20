import {
  activateEdition,
  deactivateEdition,
  deleteEdition,
} from "@/actions/admin/editions";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { EditionFormDialog } from "@/components/admin/edition-form-dialog";
import { deletedVotesWarning, plural } from "@/components/admin/format";
import { ResultsActions } from "@/components/admin/results-actions";
import { VotingDialog } from "@/components/admin/voting-dialog";
import { resultsState, resultsStateLabels } from "@/lib/admin-results";
import { hasSchedule, publishesWithClosing, scheduleSummary } from "@/lib/countdown";
import type { EditionListItem } from "@/lib/queries";
import { cn } from "@/lib/utils";

const statusLabels = {
  draft: "Rascunho",
  open: "Aberta",
  closed: "Encerrada",
} as const;

/** Ativar muda o que o público vê: o aviso diz o que acontece. */
function activateWarning(
  edition: EditionListItem,
  editions: EditionListItem[],
): string {
  const current = editions.find((item) => item.isActive);
  const parts = [
    "Por segurança, ela entra como Rascunho: ninguém vota até você abrir a votação.",
  ];
  if (edition.votingStatus === "closed") {
    parts.push(
      edition.resultsPublic
        ? "Os resultados dela deixam de ser públicos até a votação ser encerrada de novo."
        : "O que foi definido para a publicação dos resultados dela é removido.",
    );
  }
  if (current) parts.push(`${current.name} deixa de ser a edição ativa.`);
  return parts.join(" ");
}

export function EditionsTable({ editions }: { editions: EditionListItem[] }) {
  return (
    <section className="rounded-xl bg-card px-4 pt-2 pb-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 py-3">
        <h2 className="text-lg font-bold">Edições</h2>
        <EditionFormDialog />
      </div>

      {editions.length === 0 ? (
        <p>Nenhuma edição cadastrada.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left max-sm:block">
            <thead className="text-[0.8125rem] text-muted-foreground max-sm:hidden">
              <tr>
                <th scope="col" className="py-2.5 font-semibold">
                  Edição
                </th>
                <th scope="col" className="font-semibold">
                  Status
                </th>
                <th scope="col" className="pr-3 font-semibold">
                  Categorias
                </th>
                <th scope="col" className="font-semibold">
                  Votos
                </th>
                <th scope="col" className="text-right font-semibold">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {editions.map((edition) => {
                const summary = edition.isActive
                  ? scheduleSummary(edition, new Date(edition.serverNow))
                  : null;
                const resultsLabel =
                  edition.isActive &&
                  edition.votingStatus === "closed" &&
                  resultsState(edition) !== "scheduled"
                    ? resultsStateLabels[resultsState(edition)]
                    : null;
                return (
                <tr
                  key={edition.id}
                  className="border-t sm:[&>td]:py-4 sm:[&>th]:py-4 max-sm:grid max-sm:grid-cols-[auto_1fr_auto] max-sm:items-center max-sm:py-3"
                >
                  <th
                    scope="row"
                    className="py-3 pr-3 font-bold max-sm:col-span-2 max-sm:py-0 max-sm:text-base"
                  >
                    {edition.name} ({edition.year})
                  </th>
                  {/* No celular a célula se desfaz: a etiqueta fica ao lado do nome e o resto desce. */}
                  <td className="pr-3 max-sm:contents">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[0.8125rem] whitespace-nowrap max-sm:justify-self-end",
                        edition.isActive ? "bg-chart-4/35" : "bg-accent",
                      )}
                    >
                      {/* Inativa não tem votação em andamento: o status guardado não importa. */}
                      {edition.isActive ? `Ativa · ${statusLabels[edition.votingStatus]}` : "Inativa"}
                    </span>
                    {/* No celular o resumo vira uma caixa: uma informação por linha. */}
                    {edition.isActive && (summary || resultsLabel) && (
                      <div className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground max-sm:col-span-3 max-sm:mt-3 max-sm:gap-2 max-sm:rounded-lg max-sm:bg-muted/40 max-sm:p-3 max-sm:text-sm">
                        {summary?.split(". ").map((line) => (
                          <span key={line} className="block">
                            {line}
                          </span>
                        ))}
                        {publishesWithClosing(edition) && (
                          <span className="block">Resultados ocultos até essa data</span>
                        )}
                        {/* Agendados: a linha com a data já diz isso. */}
                        {resultsLabel && (
                          <span className="block sm:font-bold sm:text-primary">{resultsLabel}</span>
                        )}
                        {hasSchedule(edition) && (
                          <VotingDialog
                            key={`change-${edition.votingStatus}`}
                            edition={edition}
                            change
                            className="-mt-3 -ml-2 -mb-2 flex w-fit sm:-mt-2"
                          />
                        )}
                      </div>
                    )}
                  </td>
                  <td className="pr-3 max-sm:mt-1 max-sm:pr-0 max-sm:text-[0.8125rem] max-sm:text-muted-foreground">
                    <span className="max-sm:hidden">
                      {edition.categoryCount}
                    </span>
                    <span className="sm:hidden">
                      {plural(edition.categoryCount, "categoria", "categorias")}
                    </span>
                  </td>
                  <td className="pr-3 max-sm:mt-1 max-sm:pr-0 max-sm:text-[0.8125rem] max-sm:text-muted-foreground">
                    <span className="max-sm:hidden">{edition.voteCount}</span>
                    <span className="sm:hidden">
                      {" · "}
                      {plural(edition.voteCount, "voto", "votos")}
                    </span>
                  </td>
                  <td className="max-sm:col-span-3 max-sm:mt-3">
                    {/* Um bloco só, de largura fixa no computador: as bordas batem entre linhas e botões. */}
                    <div className="ml-auto flex flex-col gap-2 sm:w-48 lg:w-60">
                    <div className="flex gap-2">
                      {edition.isActive && (
                        <ConfirmAction
                          label="Desativar"
                          ariaLabel={`Desativar ${edition.name}`}
                          title={`Desativar ${edition.name}?`}
                          description="Ela sai da página inicial e ninguém consegue votar. Categorias e votos são mantidos. Ao ativar de novo, a votação volta como Rascunho."
                          variant="ghost"
                          size="xl"
                          triggerClassName="flex-1 rounded-md border-border text-primary sm:px-2"
                          action={deactivateEdition.bind(null, edition.id)}
                        />
                      )}
                      {!edition.isActive && (
                        <ConfirmAction
                          label="Ativar"
                          ariaLabel={`Ativar ${edition.name}`}
                          title={`Ativar ${edition.name}?`}
                          description={activateWarning(edition, editions)}
                          variant="ghost"
                          size="xl"
                          triggerClassName="flex-1 rounded-md border-border text-primary sm:px-2"
                          action={activateEdition.bind(null, edition.id)}
                        />
                      )}
                      <EditionFormDialog edition={edition} />
                      {!edition.isActive && (
                        <ConfirmAction
                          label="Excluir"
                          ariaLabel={`Excluir ${edition.name}`}
                          title={`Excluir ${edition.name}?`}
                          description={`${plural(edition.categoryCount, "categoria será excluída", "categorias serão excluídas")}. ${deletedVotesWarning(edition.voteCount)}`}
                          size="xl"
                          triggerClassName="flex-1 rounded-md border-destructive/40 bg-transparent sm:px-2 dark:bg-transparent"
                          action={deleteEdition.bind(null, edition.id)}
                        />
                      )}
                    </div>
                    {edition.isActive && (
                      // Rótulos longos quebram linha dentro da largura do bloco.
                      <div className="flex flex-col *:h-auto *:min-h-11 *:w-full *:py-2 *:whitespace-normal">
                        {edition.votingStatus === "closed" ? (
                          <ResultsActions edition={edition} />
                        ) : (
                          <VotingDialog key={edition.votingStatus} edition={edition} />
                        )}
                      </div>
                    )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
