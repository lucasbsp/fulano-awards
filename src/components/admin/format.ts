export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** Aviso usado nas confirmações de exclusão. */
export function deletedVotesWarning(count: number): string {
  if (count === 0) return "Nenhum voto será apagado.";
  return count === 1 ? "1 voto será apagado." : `${count} votos serão apagados.`;
}
