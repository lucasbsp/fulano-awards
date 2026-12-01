// Funções puras (sem dependências de servidor ou cliente).
import { slugify } from "./slug";
import type { CategoryResultDTO, EditionDTO } from "./types";

const BOM = String.fromCharCode(0xfeff); // para o Excel reconhecer UTF-8

/** Percentual com uma casa e vírgula decimal, sem o "%". */
export function formatPercent(percent: number): string {
  return percent.toFixed(1).replace(".", ",");
}

/**
 * Célula de texto: o apóstrofo impede que a planilha execute a célula como
 * fórmula; aspas quando houver separador, aspas ou quebra de linha.
 */
export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** CSV para Excel em PT-BR: BOM, separador `;` e CRLF. */
export function buildCsv(rows: string[][]): string {
  return (
    BOM + rows.map((row) => `${row.map(escapeCsvCell).join(";")}\r\n`).join("")
  );
}

export const RESULTS_HEADER = [
  "Edição",
  "Ano",
  "Categoria",
  "Jogo",
  "Votos",
  "Percentual",
  "Situação",
  "Gerado em",
];

type ResultsEdition = Pick<EditionDTO, "name" | "year" | "votingStatus">;

const TIME_ZONE = "America/Sao_Paulo";

/** Data e hora no fuso de Brasília, separadas: DD/MM/AAAA e HH:mm. */
export function formatDateTimeParts(date: Date): {
  date: string;
  time: string;
} {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: TIME_ZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  );
  return {
    date: `${parts.day}/${parts.month}/${parts.year}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** "DD/MM/AAAA HH:mm" (planilha). */
export function formatGeneratedAt(date: Date): string {
  const { date: day, time } = formatDateTimeParts(date);
  return `${day} ${time}`;
}

/** "DD/MM/AAAA às HH:mm" (textos da tela). */
export function formatGeneratedAtLong(date: Date): string {
  const { date: day, time } = formatDateTimeParts(date);
  return `${day} às ${time}`;
}

/**
 * Linhas da planilha (sem o cabeçalho), agrupadas por categoria. São a fonte do
 * arquivo e da prévia no admin; categoria sem indicados não gera grupo.
 */
export function buildResultsGroups(
  edition: ResultsEdition,
  categories: CategoryResultDTO[],
  generatedAt: Date,
): string[][][] {
  const situation = edition.votingStatus === "closed" ? "Encerrada" : "Parcial";
  const generated = formatGeneratedAt(generatedAt);
  return categories
    .filter((category) => category.rows.length > 0)
    .map((category) =>
      category.rows.map((row) => [
        edition.name,
        String(edition.year),
        category.name,
        row.name,
        String(row.votes),
        formatPercent(row.percent),
        situation,
        generated,
      ]),
    );
}

export function buildResultsCsv(
  edition: ResultsEdition,
  categories: CategoryResultDTO[],
  generatedAt: Date = new Date(),
): string {
  return buildCsv([
    RESULTS_HEADER,
    ...buildResultsGroups(edition, categories, generatedAt).flat(),
  ]);
}

/** Nome do arquivo baixado; ganha o prefixo "parcial-" enquanto a votação não foi encerrada. */
export function resultsFileName({
  name,
  year,
  votingStatus,
}: ResultsEdition): string {
  const slug = slugify(name) || "edicao";
  // Não repete o ano quando o nome da edição já termina com ele.
  const baseName = slug.endsWith(String(year)) ? slug : `${slug}-${year}`;
  const prefix = votingStatus === "closed" ? "" : "parcial-";
  return `${prefix}${baseName}-resultados.csv`;
}
