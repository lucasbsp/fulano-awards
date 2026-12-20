// Lógica pura da contagem regressiva e do resumo do agendamento (sem React).
import { formatBrasilia, toBrasiliaLocal } from "./schedule";
import type { VotingStatus } from "./types";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type ScheduleEdition = {
  votingStatus: VotingStatus;
  opensAt: string | null;
  closesAt: string | null;
  /** Publicação dos resultados; ausente = como se não houvesse (resultados públicos ao encerrar). */
  hideResults?: boolean;
  resultsAt?: string | null;
};

/**
 * O que a edição tem para contar: encerramento (aberta com prazo), abertura
 * (rascunho agendado), "encerrada" (prazo já vencido) ou "results" (encerrada com
 * resultados ocultos e publicação agendada; alvo = results_at). `null` = nada a mostrar.
 */
export type CountdownPlan =
  | { kind: "closing"; target: number }
  | { kind: "opening"; target: number }
  | { kind: "ended"; target: number }
  | { kind: "results"; target: number }
  | null;

/** `now` (ms, hora do banco): sem ele, uma publicação agendada conta como futura. */
export function countdownPlan(edition: ScheduleEdition, now?: number): CountdownPlan {
  const resultsAt = edition.resultsAt ? Date.parse(edition.resultsAt) : null;
  if (
    edition.votingStatus === "closed" &&
    edition.hideResults &&
    resultsAt !== null &&
    (now === undefined || resultsAt > now)
  ) {
    return { kind: "results", target: resultsAt };
  }
  const opensAt = edition.opensAt ? Date.parse(edition.opensAt) : null;
  const closesAt = edition.closesAt ? Date.parse(edition.closesAt) : null;
  if (edition.votingStatus === "open" && closesAt !== null) {
    return { kind: "closing", target: closesAt };
  }
  if (edition.votingStatus === "draft" && opensAt !== null) {
    return { kind: "opening", target: opensAt };
  }
  // Fechar à mão limpa o prazo: se ele ainda existe, a votação encerrou sozinha.
  if (edition.votingStatus === "closed" && closesAt !== null) {
    return { kind: "ended", target: closesAt };
  }
  return null;
}

/**
 * `days`: 24 h ou mais (mostra os dias); `hours`: menos de 24 h; `last-hour`:
 * até 1 h (vermelho); `done`: zerou.
 */
export type CountdownPhase = "days" | "hours" | "last-hour" | "done";

export type Remaining = {
  phase: CountdownPhase;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

/** Tempo que falta entre `now` e `target` (ms). Arredonda os segundos para cima: zera só no instante. */
export function remaining(target: number, now: number): Remaining {
  const left = Math.max(0, target - now);
  const total = Math.ceil(left / SECOND) * SECOND;
  const phase: CountdownPhase =
    left <= 0 ? "done" : total >= DAY ? "days" : total >= HOUR ? "hours" : "last-hour";
  return {
    phase,
    days: Math.floor(total / DAY),
    hours: Math.floor((total % DAY) / HOUR),
    minutes: Math.floor((total % HOUR) / MINUTE),
    seconds: Math.floor((total % MINUTE) / SECOND),
  };
}

function unit(value: number, singular: string, plural: string): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

export type LiveKind = "closing" | "opening" | "results";

const liveTexts: Record<LiveKind, { caption: string; line: string; verb: string; done: string }> = {
  closing: {
    caption: "A votação encerra em",
    line: "Encerra",
    verb: "para a votação encerrar",
    done: "A votação encerrou.",
  },
  opening: {
    caption: "A votação abre em",
    line: "Abre",
    verb: "para a votação abrir",
    done: "A votação abriu.",
  },
  results: {
    caption: "Os resultados saem em",
    line: "Resultados",
    verb: "para os resultados saírem",
    done: "Os resultados saíram.",
  },
};

export function countdownCaption(kind: LiveKind): string {
  return liveTexts[kind].caption;
}

/** "Encerra em 20/12/2026 às 23:59" (`when` já formatado). */
export function dateLine(kind: LiveKind, when: string): string {
  return `${liveTexts[kind].line} em ${when}`;
}

/**
 * Frase para leitor de tela. Muda só quando o texto muda (dias+horas, horas+minutos
 * ou minutos), então anunciar a cada alteração não repete a cada segundo.
 */
export function announcementText(kind: LiveKind, r: Remaining): string {
  const { verb, done } = liveTexts[kind];
  if (r.phase === "done") return done;
  if (r.phase === "last-hour") {
    const minutes = Math.max(r.minutes, 1);
    return `${minutes === 1 ? "Falta" : "Faltam"} ${unit(minutes, "minuto", "minutos")} ${verb}.`;
  }
  const parts =
    r.phase === "days"
      ? [unit(r.days, "dia", "dias"), unit(r.hours, "hora", "horas")]
      : [unit(r.hours, "hora", "horas"), unit(r.minutes, "minuto", "minutos")];
  return `Faltam ${parts.join(" e ")} ${verb}.`;
}

/** "20/12 às 23:59" (sem o ano quando é o ano de `now`). */
export function formatShort(date: Date, now: Date): string {
  const full = formatBrasilia(date); // "20/12/2026 às 23:59"
  const sameYear = full.slice(6, 10) === toBrasiliaLocal(now).slice(0, 4);
  return sameYear ? `${full.slice(0, 5)}${full.slice(10)}` : full;
}

/** Trecho sobre a publicação dos resultados; `null` = nada a dizer (públicos ao encerrar, ou já publicados). */
function resultsNote(edition: ScheduleEdition, now: Date): string | null {
  if (!edition.hideResults) return null;
  const resultsAt = edition.resultsAt ? new Date(edition.resultsAt) : null;
  // Encerrada sem data: a etiqueta "Resultados ocultos" do painel já diz.
  if (!resultsAt) return edition.votingStatus === "closed" ? null : "Resultados ocultos";
  if (edition.votingStatus === "closed" && resultsAt.getTime() <= now.getTime()) return null;
  return `Resultados agendados para ${formatShort(resultsAt, now)}`;
}

/** Encerramento e publicação dos resultados no mesmo instante, antes de encerrar. */
export function publishesWithClosing(edition: ScheduleEdition): boolean {
  const { votingStatus, opensAt, closesAt, hideResults, resultsAt } = edition;
  // Rascunho sem abertura não mostra o encerramento: fica só a nota dos resultados.
  const shown = votingStatus === "open" || (votingStatus === "draft" && Boolean(opensAt));
  if (!shown || !hideResults || !closesAt || !resultsAt) return false;
  return Date.parse(closesAt) === Date.parse(resultsAt);
}

/** Linha de resumo do agendamento para o painel; `null` = sem agendamento. */
export function scheduleSummary(edition: ScheduleEdition, now: Date): string | null {
  const opensAt = edition.opensAt ? new Date(edition.opensAt) : null;
  const closesAt = edition.closesAt ? new Date(edition.closesAt) : null;
  // Só antes de encerrar: depois, a publicação tem a própria frase.
  const together = publishesWithClosing(edition);
  // Encerra e publica no mesmo instante: uma frase só.
  const closing = (prefix: string, date: Date) =>
    `${prefix} ${formatShort(date, now)}${together ? " (junto com a publicação dos resultados)" : ""}`;
  const note = together ? null : resultsNote(edition, now);
  const join = (base: string | null) => (base && note ? `${base}. ${note}` : (base ?? note));

  if (edition.votingStatus === "open" && closesAt) return join(closing("Encerra em", closesAt));
  if (edition.votingStatus === "draft" && opensAt) {
    const tail = closesAt ? ` e ${closing("encerra em", closesAt)}` : "";
    return join(`Abre em ${formatShort(opensAt, now)}${tail}`);
  }
  if (edition.votingStatus === "closed" && closesAt) {
    return join(`Encerrada automaticamente em ${formatShort(closesAt, now)}`);
  }
  // Sem prazo: só a nota da publicação (ex.: "Resultados agendados para …"), quando houver.
  return note;
}

/** Há abertura (rascunho) ou encerramento (aberta) agendado, que dá para alterar. */
export function hasSchedule(edition: ScheduleEdition): boolean {
  if (edition.votingStatus === "draft") return Boolean(edition.opensAt);
  return edition.votingStatus === "open" && Boolean(edition.closesAt);
}

/** Próximo horário marcado (abertura, encerramento ou publicação) depois de `now` (ms); `null` = nenhum. */
export function nextTransition(
  editions: Pick<ScheduleEdition, "opensAt" | "closesAt" | "resultsAt">[],
  now: number,
): number | null {
  const upcoming = editions
    .flatMap(({ opensAt, closesAt, resultsAt }) => [opensAt, closesAt, resultsAt])
    .flatMap((value) => (value ? [Date.parse(value)] : []))
    .filter((time) => time > now);
  return upcoming.length > 0 ? Math.min(...upcoming) : null;
}
