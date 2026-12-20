// O que o painel mostra sobre a publicação dos resultados (funções puras).
import { formatShort } from "./countdown";
import type { ResultsMode } from "./results-schedule";
import type { VotingStatus } from "./types";

type ResultsFields = {
  hideResults: boolean;
  resultsAt: string | null;
};

/** Situação de uma edição encerrada. */
export type ResultsState = "public" | "scheduled" | "hidden";

export function resultsState(edition: {
  resultsPublic: boolean;
  resultsAt: string | null;
}): ResultsState {
  if (edition.resultsPublic) return "public";
  return edition.resultsAt ? "scheduled" : "hidden";
}

export const resultsStateLabels: Record<ResultsState, string> = {
  public: "Resultados públicos",
  scheduled: "Resultados agendados",
  hidden: "Resultados ocultos",
};

/** Opção que representa o que está configurado (data vencida = públicos ao encerrar). */
export function configuredResultsMode(edition: ResultsFields, now: Date): ResultsMode {
  if (!edition.hideResults) return "publish";
  if (!edition.resultsAt) return "hidden";
  return Date.parse(edition.resultsAt) > now.getTime() ? "schedule" : "publish";
}

/** "25/12 às 20:00" a partir de um ISO. */
export function shortDate(iso: string, now: Date): string {
  return formatShort(new Date(iso), now);
}

/** Aviso do diálogo de reabrir; `null` = não há publicação pendente para remover. */
export function reopenResultsWarning(
  edition: ResultsFields & { votingStatus: VotingStatus; resultsPublic: boolean },
  now: Date,
): string | null {
  if (edition.votingStatus !== "closed" || edition.resultsPublic || !edition.hideResults) {
    return null;
  }
  const removed = edition.resultsAt
    ? `A publicação agendada dos resultados (${shortDate(edition.resultsAt, now)}) será removida.`
    : "A opção de manter os resultados ocultos será removida.";
  return `${removed} Ao encerrar de novo, os resultados serão publicados automaticamente. Você pode mudar isso no diálogo de encerrar.`;
}
