// Agendamento da votação. Funções puras (sem dependências de servidor ou cliente).
//
// Fuso fixo: America/Sao_Paulo é UTC-3 o ano todo (sem horário de verão desde
// 2019). O banco guarda `timestamptz` em UTC; a digitação e a exibição são em
// horário de Brasília.
//
// Status EFETIVO (calculado na leitura com o relógio do banco, sem cron):
//   gravado "open"  e closes_at <= agora           -> "closed"
//   gravado "draft" e opens_at definido ("agendada"):
//       closes_at <= agora                          -> "closed"
//       opens_at  <= agora                          -> "open"
//       senão                                       -> "draft" (ainda não abriu)
//   qualquer outro caso                             -> o status gravado
// Sem opens_at/closes_at nada muda. A mesma regra em SQL está em
// src/lib/edition-status.ts; as duas precisam andar juntas.
import type { VotingStatus } from "./types";

export const COUNTDOWN_MODES = ["none", "banner", "box"] as const;
export type CountdownMode = (typeof COUNTDOWN_MODES)[number];

/** Brasília = UTC-3, em milissegundos. */
const BRT_OFFSET_MS = 3 * 60 * 60 * 1000;

const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** "2026-12-20T23:59" (datetime-local, Brasília) -> Date em UTC; `null` se inválido. */
export function parseBrasiliaLocal(value: string): Date | null {
  const match = LOCAL_PATTERN.exec(value.trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const utc = Date.UTC(year, month - 1, day, hour, minute) + BRT_OFFSET_MS;
  const date = new Date(utc);
  // Recusa datas que o Date "corrige" (31/02, 25h...).
  const back = new Date(utc - BRT_OFFSET_MS);
  const valid =
    back.getUTCFullYear() === year &&
    back.getUTCMonth() === month - 1 &&
    back.getUTCDate() === day &&
    back.getUTCHours() === hour &&
    back.getUTCMinutes() === minute;
  return valid ? date : null;
}

/** Date (UTC) -> "2026-12-20T23:59" em horário de Brasília, para o datetime-local. */
export function toBrasiliaLocal(date: Date): string {
  return new Date(date.getTime() - BRT_OFFSET_MS).toISOString().slice(0, 16);
}

/** "20/12/2026 às 23:59", em Brasília. */
export function formatBrasilia(date: Date): string {
  const local = toBrasiliaLocal(date);
  const [year, month, day] = local.slice(0, 10).split("-");
  return `${day}/${month}/${year} às ${local.slice(11)}`;
}

/** Status efetivo; `now` deve vir do relógio do banco. */
export function effectiveStatus(
  stored: VotingStatus,
  opensAt: Date | null,
  closesAt: Date | null,
  now: Date,
): VotingStatus {
  const closed = closesAt !== null && closesAt.getTime() <= now.getTime();
  if (stored === "open") return closed ? "closed" : "open";
  if (stored === "draft" && opensAt) {
    if (closed) return "closed";
    return opensAt.getTime() <= now.getTime() ? "open" : "draft";
  }
  return stored;
}

/**
 * Resultados públicos = status EFETIVO "closed" E (hide_results = false OU
 * (results_at definido E results_at <= agora)). `status` é o efetivo; `now` vem
 * do relógio do banco. A mesma regra em SQL está em src/lib/edition-status.ts
 * (`resultsPublicSql`); as duas precisam andar juntas.
 */
export function resultsArePublic(
  edition: { status: VotingStatus; hideResults: boolean; resultsAt: Date | null },
  now: Date,
): boolean {
  if (edition.status !== "closed") return false;
  if (!edition.hideResults) return true;
  return edition.resultsAt !== null && edition.resultsAt.getTime() <= now.getTime();
}
