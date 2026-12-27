import { describe, expect, it } from "vitest";
import {
  advanceLabel,
  applyOrder,
  buildCeremony,
  gridColumns,
  joinNames,
  keyAction,
  lastPosition,
  sceneAt,
} from "./ceremony";

const nominee = (id: number, voteCount: number) => ({
  id,
  name: `Jogo ${id}`,
  imageUrl: "/capa.png",
  coverStyle: "wide" as const,
  voteCount,
});

const list = [{ id: 1 }, { id: 2 }, { id: 3 }];
const ids = (items: { id: number }[]) => items.map((item) => item.id);

describe("applyOrder", () => {
  it("sem ordem salva, ou inválida, mantém a da página", () => {
    for (const saved of [null, undefined, "3,2,1", { a: 1 }, []]) {
      expect(ids(applyOrder(list, saved))).toEqual([1, 2, 3]);
    }
  });
  it("aplica a ordem e ignora ids que não existem mais", () => {
    expect(ids(applyOrder(list, [3, 99, 1, 2]))).toEqual([3, 1, 2]);
  });
  it("categoria nova vai para o começo", () => {
    expect(ids(applyOrder(list, [3, 1]))).toEqual([2, 3, 1]);
  });
});

describe("buildCeremony", () => {
  const source = [
    { id: 1, name: "Primeira", nominees: [nominee(10, 1), nominee(11, 5)] },
    { id: 2, name: "Sem votos", nominees: [nominee(12, 0)] },
    { id: 3, name: "Empate", nominees: [nominee(13, 2), nominee(14, 2)] },
  ];

  it("pula categoria sem voto e aplica a ordem", () => {
    const result = buildCeremony(source, [3, 1]);
    expect(ids(result.categories)).toEqual([3, 1]);
    expect(result.skipped).toEqual(["Sem votos"]);
    expect(result.categories[0].nominees.map((item) => item.isWinner)).toEqual([true, true]);
  });

  it("a posição dos indicados não depende dos votos", () => {
    expect(ids(buildCeremony(source, null).categories[0].nominees)).toEqual([10, 11]);
  });

  it("não leva contagens para o navegador", () => {
    expect(JSON.stringify(buildCeremony(source, null))).not.toMatch(/voteCount|votes|percent/);
  });
});

describe("cenas", () => {
  it("abertura, três por categoria e resumo", () => {
    const kinds = (count: number) =>
      Array.from({ length: lastPosition(count) + 1 }, (_, i) => sceneAt(i, count).kind);
    expect(kinds(1)).toEqual(["opening", "nominees", "suspense", "winner", "summary"]);
    expect(kinds(3)).toHaveLength(11);
    expect(sceneAt(7, 3)).toEqual({ kind: "nominees", index: 2 });
  });
  it("rótulos do botão", () => {
    expect([0, 1, 2, 3, 6, 7].map((i) => advanceLabel(i, 2))).toEqual([
      "Primeira categoria",
      "Revelar vencedor",
      "Mostrar agora",
      "Próxima categoria",
      "Ver todos os vencedores",
      "",
    ]);
  });
});

describe("teclas, colunas e nomes", () => {
  it("teclas", () => {
    expect([" ", "PageDown", "ArrowRight"].map(keyAction)).toEqual(["next", "next", "next"]);
    expect(["PageUp", "ArrowLeft"].map(keyAction)).toEqual(["back", "back"]);
    expect(["ArrowDown", "Enter", "a"].map(keyAction)).toEqual([null, null, null]);
  });
  it("colunas", () => {
    expect([1, 4, 5, 6, 7, 9, 11].map(gridColumns)).toEqual([1, 4, 3, 3, 4, 5, 6]);
  });
  it("nomes", () => {
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A", "B"])).toBe("A e B");
    expect(joinNames(["A", "B", "C"])).toBe("A, B e C");
  });
});
