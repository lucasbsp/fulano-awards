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
  return BOM + rows.map((row) => `${row.map(escapeCsvCell).join(";")}\r\n`).join("");
}

export const RESULTS_HEADER = ["Edição", "Ano", "Categoria", "Jogo", "Votos", "Percentual"];

type ResultsEdition = Pick<EditionDTO, "name" | "year">;

/**
 * Linhas da planilha (sem o cabeçalho), agrupadas por categoria. São a fonte do
 * arquivo e da prévia no admin; categoria sem indicados não gera grupo.
 */
export function buildResultsGroups(
  edition: ResultsEdition,
  categories: CategoryResultDTO[],
): string[][][] {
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
      ]),
    );
}

export function buildResultsCsv(edition: ResultsEdition, categories: CategoryResultDTO[]): string {
  return buildCsv([RESULTS_HEADER, ...buildResultsGroups(edition, categories).flat()]);
}

/** Nome do arquivo baixado. */
export function resultsFileName({ name, year }: ResultsEdition): string {
  const slug = slugify(name) || "edicao";
  // Não repete o ano quando o nome da edição já termina com ele.
  const baseName = slug.endsWith(String(year)) ? slug : `${slug}-${year}`;
  return `${baseName}-resultados.csv`;
}
