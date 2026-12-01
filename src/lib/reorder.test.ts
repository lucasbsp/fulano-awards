import { describe, expect, it } from "vitest";
import { moveItem, shiftFor, targetIndex } from "./reorder";

describe("moveItem", () => {
  const list = ["a", "b", "c", "d"];

  it("leva o item de uma ponta à outra sem alterar a original", () => {
    expect(moveItem(list, 0, 3)).toEqual(["b", "c", "d", "a"]);
    expect(moveItem(list, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(list).toEqual(["a", "b", "c", "d"]);
  });

  it("não muda nada com origem igual ao destino ou posição fora da lista", () => {
    expect(moveItem(list, 2, 2)).toEqual(list);
    expect(moveItem(list, 0, -1)).toEqual(list);
    expect(moveItem(list, 4, 0)).toEqual(list);
  });
});

describe("targetIndex", () => {
  const midpoints = [25, 83, 141, 199];

  it("fica na própria posição enquanto não passa do meio de um vizinho", () => {
    expect(targetIndex(midpoints, 1, 83)).toBe(1);
    expect(targetIndex(midpoints, 1, 30)).toBe(1);
    expect(targetIndex(midpoints, 1, 140)).toBe(1);
  });

  it("conta os outros itens que ficaram acima", () => {
    expect(targetIndex(midpoints, 1, 150)).toBe(2);
    expect(targetIndex(midpoints, 1, 20)).toBe(0);
    expect(targetIndex(midpoints, 0, 999)).toBe(3);
    expect(targetIndex(midpoints, 3, -999)).toBe(0);
  });
});

describe("shiftFor", () => {
  it("descendo, os vizinhos do caminho sobem", () => {
    expect([0, 1, 2, 3].map((index) => shiftFor(index, 0, 2, 58))).toEqual([0, -58, -58, 0]);
  });

  it("subindo, os vizinhos do caminho descem", () => {
    expect([0, 1, 2, 3].map((index) => shiftFor(index, 3, 1, 58))).toEqual([0, 58, 58, 0]);
  });

  it("parado, ninguém se mexe", () => {
    expect([0, 1, 2].map((index) => shiftFor(index, 1, 1, 58))).toEqual([0, 0, 0]);
  });
});
