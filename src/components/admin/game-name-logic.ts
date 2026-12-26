// Lógica pura do aviso de nome repetido (sem React nem servidor).
import { normalizeText } from "@/lib/search";

export type NameMatch = { id: number; name: string };

/** Resultado de uma checagem: para qual nome foi feita e o jogo encontrado. */
export type NameCheck = { name: string; match: NameMatch | null };

/** Sem caixa, acento e com espaços internos reduzidos a um. */
export function comparableName(name: string): string {
  return normalizeText(name).replace(/\s+/g, " ");
}

export function sameGameName(a: string, b: string): boolean {
  const left = comparableName(a);
  return left !== "" && left === comparableName(b);
}

/**
 * O jogo repetido que vale avisar para o nome atual, ou null. Ignora checagens de
 * outro nome (respostas atrasadas) e o próprio jogo, na edição.
 */
export function nameWarning(
  check: NameCheck | null,
  currentName: string,
  ownGameId?: number,
): NameMatch | null {
  if (!check?.match) return null;
  if (!sameGameName(check.name, currentName)) return null;
  if (ownGameId !== undefined && check.match.id === ownGameId) return null;
  return check.match;
}

/** Vale consultar o servidor? Só com nome preenchido e que ainda não foi checado. */
export function needsNameCheck(check: NameCheck | null, currentName: string): boolean {
  if (comparableName(currentName) === "") return false;
  return !(check && sameGameName(check.name, currentName));
}

/** O aviso exibido no cadastro rápido: o da checagem ou, enquanto ela não vem, o da leitura da loja. */
export function visibleSameName(
  warning: NameMatch | null,
  fromLookup: NameMatch | null,
  currentName: string,
): NameMatch | null {
  if (warning) return warning;
  return fromLookup && sameGameName(fromLookup.name, currentName) ? fromLookup : null;
}
