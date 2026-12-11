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
};

/**
 * O que a edição tem para contar: encerramento (aberta com prazo), abertura
 * (rascunho agendado) ou "encerrada" (prazo já vencido). `null` = nada a mostrar.
 */
export type CountdownPlan =
  | { kind: "closing"; target: number }
  | { kind: "opening"; target: number }
  | { kind: "ended"; target: number }
  | null;

export function countdownPlan(edition: ScheduleEdition): CountdownPlan {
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

/**
 * Frase para leitor de tela. Muda só quando o texto muda (dias+horas, horas+minutos
 * ou minutos), então anunciar a cada alteração não repete a cada segundo.
 */
export function announcementText(kind: "closing" | "opening", r: Remaining): string {
  const verb = kind === "closing" ? "para a votação encerrar" : "para a votação abrir";
  if (r.phase === "done") return kind === "closing" ? "A votação encerrou." : "A votação abriu.";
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
function formatShort(date: Date, now: Date): string {
  const full = formatBrasilia(date); // "20/12/2026 às 23:59"
  const sameYear = full.slice(6, 10) === toBrasiliaLocal(now).slice(0, 4);
  return sameYear ? `${full.slice(0, 5)}${full.slice(10)}` : full;
}

/** Linha de resumo do agendamento para o painel; `null` = sem agendamento. */
export function scheduleSummary(edition: ScheduleEdition, now: Date): string | null {
  const opensAt = edition.opensAt ? new Date(edition.opensAt) : null;
  const closesAt = edition.closesAt ? new Date(edition.closesAt) : null;
  if (edition.votingStatus === "open" && closesAt) {
    return `Encerra em ${formatShort(closesAt, now)}`;
  }
  if (edition.votingStatus === "draft" && opensAt) {
    const closing = closesAt ? ` e encerra em ${formatShort(closesAt, now)}` : "";
    return `Abre em ${formatShort(opensAt, now)}${closing}`;
  }
  if (edition.votingStatus === "closed" && closesAt) {
    return `Encerrada automaticamente em ${formatShort(closesAt, now)}`;
  }
  return null;
}
