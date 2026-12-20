// Validação central do agendamento da votação junto com a publicação dos
// resultados. Função pura (sem banco, sem relógio próprio): `now` vem de quem chama
// (o relógio do banco, na ação).
//
// Vocabulário: A = abertura (opensAt), E = encerramento (closesAt), R = publicação
// dos resultados (resultsAt).
//
// resultsMode:
//   "publish":  resultados públicos ao encerrar (hide_results false, results_at nulo)
//   "schedule": ocultos até R (hide_results true, results_at = R)
//   "hidden":   ocultos até o admin publicar (hide_results true, results_at nulo)
//
// Só "schedule" usa R. Conflitos entre E e R não são decididos aqui: voltam como
// `conflict` e a tela pergunta (resolution) antes de gravar qualquer coisa.
import type { VotingStatus } from "./types";

export const RESULTS_MODES = ["publish", "schedule", "hidden"] as const;
export type ResultsMode = (typeof RESULTS_MODES)[number];

/**
 * Como resolver um conflito:
 *   "close-with-results": R sem E -> E := R
 *   "close-at-results":   R antes de E -> E := R
 *   "results-at-close":   R antes de E -> R := E
 */
export const SCHEDULE_RESOLUTIONS = [
  "close-with-results",
  "close-at-results",
  "results-at-close",
] as const;
export type ScheduleResolution = (typeof SCHEDULE_RESOLUTIONS)[number];

export type PlanScheduleInput = {
  /** Status EFETIVO da edição. */
  status: VotingStatus;
  opensAt: Date | null;
  closesAt: Date | null;
  resultsMode: ResultsMode;
  resultsAt: Date | null;
  now: Date;
  resolution?: ScheduleResolution;
};

export type PlanScheduleResult =
  | {
      ok: true;
      opensAt: Date | null;
      closesAt: Date | null;
      /** `undefined` (edição encerrada): não mexer nas colunas de publicação. */
      hideResults: boolean | undefined;
      resultsAt: Date | null | undefined;
    }
  | {
      /** Nada deve ser gravado; a tela mostra as datas e pede a escolha. */
      conflict: "closing-missing" | "results-before-closing";
      closesAt: Date | null;
      resultsAt: Date;
    }
  | { fieldErrors: Record<string, string> };

export const MESSAGES = {
  future: "Informe uma data e hora no futuro.",
  closeAfterOpen: "O encerramento precisa ser depois da abertura.",
  openBeforeResults: "A abertura precisa ser antes da publicação dos resultados.",
  reopenFirst: "Reabra a votação para definir um novo prazo.",
  resultsAtRequired: "Informe a data e hora da publicação dos resultados.",
  resultsClosed:
    "A votação já foi encerrada: a data da publicação dos resultados é alterada na própria publicação dos resultados, não no agendamento.",
  badResolution: "Escolha uma das opções para resolver a data da publicação dos resultados.",
} as const;

const time = (date: Date) => date.getTime();

export function planSchedule(input: PlanScheduleInput): PlanScheduleResult {
  const { status, resultsMode, now, resolution } = input;
  const fieldErrors: Record<string, string> = {};
  let { opensAt, closesAt } = input;
  const submittedResultsAt = resultsMode === "schedule" ? input.resultsAt : null;

  // Edição encerrada: o prazo não se altera e a publicação não é definida aqui.
  if (status === "closed") {
    if (closesAt) {
      fieldErrors.closesAt = time(closesAt) <= time(now) ? MESSAGES.future : MESSAGES.reopenFirst;
    }
    if (submittedResultsAt) fieldErrors.resultsAt = MESSAGES.resultsClosed;
    if (Object.keys(fieldErrors).length > 0) return { fieldErrors };
    return { ok: true, opensAt, closesAt: null, hideResults: undefined, resultsAt: undefined };
  }

  // Abertura só vale em rascunho; nos outros estados ela já aconteceu.
  if (status === "draft") {
    if (opensAt && time(opensAt) <= time(now)) fieldErrors.opensAt = MESSAGES.future;
  } else {
    opensAt = null;
  }
  if (closesAt && time(closesAt) <= time(now)) fieldErrors.closesAt = MESSAGES.future;

  if (resultsMode === "schedule") {
    if (!submittedResultsAt) fieldErrors.resultsAt = MESSAGES.resultsAtRequired;
    else if (time(submittedResultsAt) <= time(now)) fieldErrors.resultsAt = MESSAGES.future;
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  let resultsAt = submittedResultsAt;
  let derivedFromResults = false;

  if (resultsAt && (closesAt === null || time(resultsAt) < time(closesAt))) {
    const kind = closesAt === null ? "closing-missing" : "results-before-closing";
    const allowed: ScheduleResolution[] =
      kind === "closing-missing"
        ? ["close-with-results"]
        : ["close-at-results", "results-at-close"];

    if (resolution === undefined) {
      // A abertura inválida em relação ao encerramento digitado vale antes de perguntar.
      if (opensAt && closesAt && time(closesAt) <= time(opensAt)) {
        return { fieldErrors: { closesAt: MESSAGES.closeAfterOpen } };
      }
      return { conflict: kind, closesAt, resultsAt };
    }
    if (!allowed.includes(resolution)) {
      return { fieldErrors: { resolution: MESSAGES.badResolution } };
    }
    if (resolution === "results-at-close") {
      resultsAt = closesAt;
    } else {
      closesAt = resultsAt;
      derivedFromResults = true;
    }
  }

  if (opensAt && closesAt && time(closesAt) <= time(opensAt)) {
    return derivedFromResults
      ? { fieldErrors: { opensAt: MESSAGES.openBeforeResults } }
      : { fieldErrors: { closesAt: MESSAGES.closeAfterOpen } };
  }

  return {
    ok: true,
    opensAt,
    closesAt,
    hideResults: resultsMode !== "publish",
    resultsAt: resultsMode === "schedule" ? resultsAt : null,
  };
}
