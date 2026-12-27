/** Ids com o maior número de votos (empate: todos). Sem votos, ninguém vence. */
export function winnerIds(nominees: readonly { id: number; voteCount: number }[]): Set<number> {
  const top = Math.max(0, ...nominees.map((nominee) => nominee.voteCount));
  if (top === 0) return new Set();
  return new Set(nominees.filter((nominee) => nominee.voteCount === top).map((nominee) => nominee.id));
}
