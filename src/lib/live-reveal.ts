// Revelação ao vivo: o que o público vê durante a cerimônia (funções puras).
import type { CoverStyle } from "./stores";
import { winnerIds } from "./winners";

/** Só vencedores: nada de contagem, porcentagem ou demais indicados. */
export type LiveCategory = {
  categoryId: number;
  name: string;
  winners: { gameId: number; name: string; imageUrl: string; coverStyle: CoverStyle }[];
};

export type LiveResults = {
  /** A revelada por último vem primeiro. */
  categories: LiveCategory[];
  /** Categorias com voto, as que a cerimônia revela. */
  total: number;
};

type Source = {
  id: number;
  name: string;
  nominees: {
    id: number;
    name: string;
    imageUrl: string;
    coverStyle: CoverStyle;
    voteCount: number;
  }[];
};

/** `revealedIds` em ordem de revelação; ids sem voto ou que não existem são ignorados. */
export function liveResults(categories: Source[], revealedIds: number[]): LiveResults {
  const voted = new Map<number, LiveCategory>();
  for (const category of categories) {
    const top = winnerIds(category.nominees);
    if (top.size === 0) continue;
    voted.set(category.id, {
      categoryId: category.id,
      name: category.name,
      // Campo por campo: o que não está aqui não sai do servidor.
      winners: category.nominees
        .filter((nominee) => top.has(nominee.id))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map(({ id, name, imageUrl, coverStyle }) => ({ gameId: id, name, imageUrl, coverStyle })),
    });
  }
  return {
    categories: revealedIds.flatMap((id) => voted.get(id) ?? []).reverse(),
    total: voted.size,
  };
}
