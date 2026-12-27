// Modo cerimônia: funções puras (ordem, cenas, teclas), sem React.
import { winnerIds } from "./winners";

export type CeremonyNominee = {
  id: number;
  name: string;
  imageUrl: string;
  coverStyle: "wide" | "icon";
  isWinner: boolean;
};

export type CeremonyCategory = { id: number; name: string; nominees: CeremonyNominee[] };

type SourceCategory = {
  id: number;
  name: string;
  nominees: (Omit<CeremonyNominee, "isWinner"> & { voteCount: number })[];
};

/**
 * Aplica a ordem salva. Categorias fora dela vão para o começo, na ordem da
 * página, para não tomar o lugar da principal no fim.
 */
export function applyOrder<T extends { id: number }>(categories: readonly T[], saved: unknown): T[] {
  const order = Array.isArray(saved) ? saved : [];
  const position = new Map<unknown, number>(order.map((id, index) => [id, index]));
  return [...categories].sort((a, b) => (position.get(a.id) ?? -1) - (position.get(b.id) ?? -1));
}

/**
 * Categorias da cerimônia: sem as que não têm voto, na ordem salva e sem
 * contagens. Os indicados ficam na ordem recebida (a da página), para a posição
 * não entregar o vencedor.
 */
export function buildCeremony(
  categories: readonly SourceCategory[],
  savedOrder: unknown,
): { categories: CeremonyCategory[]; skipped: string[] } {
  const voted: CeremonyCategory[] = [];
  const skipped: string[] = [];
  for (const category of categories) {
    const winners = winnerIds(category.nominees);
    if (winners.size === 0) {
      skipped.push(category.name);
      continue;
    }
    voted.push({
      id: category.id,
      name: category.name,
      nominees: category.nominees.map(({ id, name, imageUrl, coverStyle }) => ({
        id,
        name,
        imageUrl,
        coverStyle,
        isWinner: winners.has(id),
      })),
    });
  }
  return { categories: applyOrder(voted, savedOrder), skipped };
}

export type Scene =
  | { kind: "opening" }
  | { kind: "nominees" | "suspense" | "winner"; index: number }
  | { kind: "summary" };

const STEPS = ["nominees", "suspense", "winner"] as const;

/** Posição do resumo final: abertura, três cenas por categoria e o resumo. */
export function lastPosition(count: number): number {
  return count * STEPS.length + 1;
}

export function sceneAt(position: number, count: number): Scene {
  if (position <= 0) return { kind: "opening" };
  if (position >= lastPosition(count)) return { kind: "summary" };
  return {
    kind: STEPS[(position - 1) % STEPS.length],
    index: Math.floor((position - 1) / STEPS.length),
  };
}

export function advanceLabel(position: number, count: number): string {
  const scene = sceneAt(position, count);
  if (scene.kind === "opening") return "Primeira categoria";
  if (scene.kind === "nominees") return "Revelar vencedor";
  if (scene.kind === "suspense") return "Mostrar agora";
  // O resumo é o fim: sem botão de avançar.
  if (scene.kind === "summary") return "";
  return scene.index === count - 1 ? "Ver todos os vencedores" : "Próxima categoria";
}

/** Teclado e passador de slides. Seta para cima e para baixo ficam para rolar. */
export function keyAction(key: string): "next" | "back" | null {
  if (key === " " || key === "PageDown" || key === "ArrowRight") return "next";
  if (key === "PageUp" || key === "ArrowLeft") return "back";
  return null;
}

/** Colunas dos indicados em tela larga. */
export function gridColumns(count: number): number {
  if (count <= 4) return Math.max(count, 1);
  if (count <= 6) return 3;
  if (count <= 8) return 4;
  return count <= 10 ? 5 : 6;
}

/** "A", "A e B", "A, B e C". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}
