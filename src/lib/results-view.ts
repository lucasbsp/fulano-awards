// O que as telas públicas dizem sobre os resultados (funções puras, sem React).
// "Encerrada" não significa "resultados públicos": quem manda é `resultsPublic`.
import { formatShort } from "./countdown";
import { formatBrasilia } from "./schedule";
import type { EditionDTO } from "./types";

type ResultsEdition = Pick<
  EditionDTO,
  "votingStatus" | "resultsPublic" | "resultsAt" | "serverNow"
>;

/**
 * Abas "Indicados/Resultados" do cabeçalho: o admin as vê já no encerramento; o
 * público, com os resultados publicados ou durante a revelação ao vivo (`live`).
 */
export function showResultsTabs(
  edition: ResultsEdition | null,
  isAdmin: boolean,
  live = false,
): boolean {
  if (!edition) return false;
  return edition.resultsPublic || live || (isAdmin && edition.votingStatus === "closed");
}

/** Aviso da home com a votação encerrada; `link` = mostrar "Ver os resultados". */
export function closedNotice(
  edition: ResultsEdition,
  live = false,
): { text: string; link: boolean } {
  if (edition.resultsPublic) return { text: "A votação foi encerrada.", link: true };
  if (live) return { text: "Cerimônia ao vivo: os vencedores estão sendo revelados.", link: true };
  // Com data marcada, a contagem (ou a linha da data) no banner já diz quando saem.
  const text = edition.resultsAt
    ? "A votação foi encerrada."
    : "A votação foi encerrada. Os resultados serão divulgados em breve.";
  return { text, link: false };
}

/** Mensagem de /resultados para quem ainda não pode ver. */
export function lockedMessage(
  reason: "not-closed" | "scheduled" | "hidden",
  edition: ResultsEdition & Pick<EditionDTO, "countdownMode">,
): string {
  if (reason === "not-closed") return "Os resultados serão publicados quando a votação encerrar.";
  if (reason === "scheduled" && edition.resultsAt) {
    // Com a contagem na tela, a data já aparece nela.
    if (edition.countdownMode !== "none") return "A votação foi encerrada.";
    return `Os resultados serão divulgados em ${formatBrasilia(new Date(edition.resultsAt))}.`;
  }
  return "Os resultados ainda não foram divulgados. Volte em breve.";
}

/** Faixa do admin em /resultados; `null` = os resultados já são públicos. */
export function previewNotice(edition: ResultsEdition): string | null {
  if (edition.resultsPublic) return null;
  const prefix = "Prévia visível só para administradores:";
  if (edition.votingStatus !== "closed") return `${prefix} a votação não foi encerrada.`;
  if (!edition.resultsAt) return `${prefix} os resultados ainda não foram publicados.`;
  const when = formatShort(new Date(edition.resultsAt), new Date(edition.serverNow));
  return `${prefix} os resultados serão publicados em ${when}.`;
}
