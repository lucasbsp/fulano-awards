// Função pura (sem dependências de servidor ou cliente).

export const MAX_SLUG_LENGTH = 60;

/** "Melhor Narrativa!" -> "melhor-narrativa". Pode devolver string vazia. */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/, "");
}
