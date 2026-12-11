import {
  activateEdition,
  deactivateEdition,
  deleteEdition,
} from "@/actions/admin/editions";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { EditionFormDialog } from "@/components/admin/edition-form-dialog";
import { deletedVotesWarning, plural } from "@/components/admin/format";
import { ScheduleDialog } from "@/components/admin/schedule-dialog";
import { scheduleSummary } from "@/lib/countdown";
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
      "Os resultados dela deixam de ser públicos até a votação ser encerrada de novo.",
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
          <table className="w-full min-w-140 text-left max-sm:block max-sm:min-w-0">
            <thead className="text-[0.8125rem] text-muted-foreground max-sm:hidden">
              <tr>
                <th scope="col" className="py-2.5 font-semibold">
                  Edição
                </th>
                <th scope="col" className="font-semibold">
                  Status
                </th>
                <th scope="col" className="font-semibold">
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
              {editions.map((edition) => (
                <tr
                  key={edition.id}
                  className="border-t max-sm:grid max-sm:grid-cols-[auto_1fr_auto] max-sm:items-center max-sm:py-3"
                >
                  <th
                    scope="row"
                    className="py-3 pr-3 font-bold max-sm:col-span-2 max-sm:py-0"
                  >
                    {edition.name} ({edition.year})
                  </th>
                  <td className="pr-3 max-sm:pr-0">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[0.8125rem] whitespace-nowrap",
                        edition.isActive ? "bg-chart-4/35" : "bg-accent",
                      )}
                    >
                      {edition.isActive && "Ativa · "}
                      {statusLabels[edition.votingStatus]}
                    </span>
                    {scheduleSummary(edition, new Date(edition.serverNow)) && (
                      <span className="mt-1 block text-xs text-muted-foreground max-sm:text-[0.8125rem]">
                        {scheduleSummary(edition, new Date(edition.serverNow))}
                      </span>
                    )}
                  </td>
                  <td className="max-sm:mt-1 max-sm:text-[0.8125rem] max-sm:text-muted-foreground">
                    <span className="max-sm:hidden">
                      {edition.categoryCount}
                    </span>
                    <span className="sm:hidden">
                      {plural(edition.categoryCount, "categoria", "categorias")}
                    </span>
                  </td>
                  <td className="max-sm:mt-1 max-sm:text-[0.8125rem] max-sm:text-muted-foreground">
                    <span className="max-sm:hidden">{edition.voteCount}</span>
                    <span className="sm:hidden">
                      {" · "}
                      {plural(edition.voteCount, "voto", "votos")}
                    </span>
                  </td>
                  <td className="max-sm:col-span-3 max-sm:mt-3">
                    <div className="flex justify-end max-sm:gap-2">
                      {edition.isActive && (
                        <ConfirmAction
                          label="Desativar"
                          ariaLabel={`Desativar ${edition.name}`}
                          title={`Desativar ${edition.name}?`}
                          description="Ela sai da página inicial e ninguém consegue votar. Categorias e votos são mantidos. Ao ativar de novo, a votação volta como Rascunho."
                          variant="ghost"
                          size="xl"
                          triggerClassName="text-primary max-sm:min-h-11 max-sm:flex-1 max-sm:rounded-md max-sm:border max-sm:border-border"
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
                          triggerClassName="text-primary max-sm:min-h-11 max-sm:flex-1 max-sm:rounded-md max-sm:border max-sm:border-border"
                          action={activateEdition.bind(null, edition.id)}
                        />
                      )}
                      <EditionFormDialog edition={edition} />
                      <ScheduleDialog
                        edition={edition}
                        triggerClassName="text-primary max-sm:min-h-11 max-sm:flex-1 max-sm:rounded-md max-sm:border max-sm:border-border"
                      />
                      {!edition.isActive && (
                        <ConfirmAction
                          label="Excluir"
                          ariaLabel={`Excluir ${edition.name}`}
                          title={`Excluir ${edition.name}?`}
                          description={`${plural(edition.categoryCount, "categoria será excluída", "categorias serão excluídas")}. ${deletedVotesWarning(edition.voteCount)}`}
                          size="xl"
                          triggerClassName="bg-transparent max-sm:rounded-md max-sm:border max-sm:border-destructive/40 max-sm:min-h-11 max-sm:flex-1 dark:bg-transparent"
                          action={deleteEdition.bind(null, edition.id)}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
