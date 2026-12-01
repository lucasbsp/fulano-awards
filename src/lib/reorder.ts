// Funções puras da ordenação por arraste.

/** Nova lista com o item de `from` em `to`. Posições fora da lista não mudam nada. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return next;
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Posição de destino do item arrastado: quantos outros itens têm o ponto médio
 * acima do centro dele.
 */
export function targetIndex(midpoints: readonly number[], from: number, centerY: number): number {
  return midpoints.filter((midpoint, index) => index !== from && midpoint < centerY).length;
}

/**
 * Quanto um vizinho se desloca para abrir espaço enquanto o item vai de `from`
 * para `to`. `size` é a altura do arrastado somada ao espaço entre os itens.
 */
export function shiftFor(index: number, from: number, to: number, size: number): number {
  if (index > from && index <= to) return -size;
  if (index >= to && index < from) return size;
  return 0;
}
