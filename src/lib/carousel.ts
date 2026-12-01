/** Posição em que o carrossel de indicados abre: a do jogo votado ou o começo. */
export function initialSlide(
  items: readonly { id: number }[],
  votedId: number | undefined,
): number {
  return Math.max(0, items.findIndex((item) => item.id === votedId));
}
