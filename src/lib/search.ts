// Função pura (sem dependências de servidor ou cliente).
import type { CategoryDTO } from "./types";

/** Sem acento e sem caixa: "Ação " -> "acao". */
export function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** `"none"`: jogos sem categoria na edição ativa; número: id de uma categoria. */
export type GameCategoryFilter = "all" | "none" | number;

/** Filtro da lista de jogos do admin: por nome e por categoria. */
export function filterGames<T extends { name: string; categories: { id: number }[] }>(
  games: T[],
  query: string,
  filter: GameCategoryFilter,
): T[] {
  const term = normalizeText(query);
  return games.filter((game) => {
    if (term && !normalizeText(game.name).includes(term)) return false;
    if (filter === "all") return true;
    if (filter === "none") return game.categories.length === 0;
    return game.categories.some((category) => category.id === filter);
  });
}

/**
 * Busca por categoria e por jogo. Se o nome da categoria bate, ela vem inteira;
 * senão, só com os jogos que batem. Categorias sem resultado saem da lista.
 */
export function filterCategories(categories: CategoryDTO[], query: string): CategoryDTO[] {
  const term = normalizeText(query);
  if (!term) return categories;

  return categories.flatMap((category) => {
    if (normalizeText(category.name).includes(term)) return [category];
    const nominees = category.nominees.filter((game) => normalizeText(game.name).includes(term));
    return nominees.length > 0 ? [{ ...category, nominees }] : [];
  });
}
