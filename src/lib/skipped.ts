// Categorias puladas: ficam só no navegador (localStorage), uma lista de ids por edição.
// Nada aqui pode lançar: o armazenamento pode estar bloqueado, cheio ou com lixo.
import type { VotingStatus } from "@/lib/types";

type SkipStorage = Pick<Storage, "getItem" | "setItem">;

export function skippedKey(editionId: number): string {
  return `awards:skipped:${editionId}`;
}

/** Valor gravado → ids. Qualquer coisa que não seja uma lista de inteiros é descartada. */
export function parseSkipped(raw: string): number[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((id): id is number => Number.isInteger(id)))];
  } catch {
    return [];
  }
}

/** Marca ou desmarca. Sem mudança, devolve a própria lista. */
export function toggleSkipped(ids: number[], categoryId: number, skipped: boolean): number[] {
  if (ids.includes(categoryId) === skipped) return ids;
  return skipped ? [...ids, categoryId] : ids.filter((id) => id !== categoryId);
}

/**
 * Marcas que valem na tela: só com votação aberta, de categorias que existem e
 * que estão sem voto.
 */
export function activeSkipped(
  marked: number[],
  categories: readonly { id: number }[],
  votes: Record<number, number>,
  status: VotingStatus | undefined,
): Set<number> {
  if (status !== "open") return new Set();
  const set = new Set(marked);
  return new Set(
    categories.map(({ id }) => id).filter((id) => set.has(id) && votes[id] === undefined),
  );
}

/** Armazenamento no formato que o `useSyncExternalStore` espera. */
export function createSkippedStore(getStorage: () => SkipStorage) {
  // Só usada quando não dá para gravar: a marca vale até a página ser recarregada.
  const memory = new Map<string, string>();
  const listeners = new Set<() => void>();

  /** O texto gravado (valor estável para o snapshot); vazio se não houver. */
  const read = (editionId: number): string => {
    const key = skippedKey(editionId);
    const fallback = memory.get(key);
    if (fallback !== undefined) return fallback;
    try {
      return getStorage().getItem(key) ?? "";
    } catch {
      return "";
    }
  };

  const set = (editionId: number, categoryId: number, skipped: boolean) => {
    const ids = parseSkipped(read(editionId));
    const next = toggleSkipped(ids, categoryId, skipped);
    if (next === ids) return;

    const key = skippedKey(editionId);
    const raw = JSON.stringify(next);
    try {
      getStorage().setItem(key, raw);
      memory.delete(key);
    } catch {
      memory.set(key, raw);
    }
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { read, set, subscribe };
}

// O acesso a `window.localStorage` também pode lançar: por isso a função.
export const skippedStore = createSkippedStore(() => window.localStorage);
