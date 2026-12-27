import { describe, expect, it } from "vitest";
import { winnerIds } from "./winners";

const nominees = (...votes: number[]) => votes.map((voteCount, id) => ({ id, voteCount }));

describe("winnerIds", () => {
  it("vencedor único", () => expect([...winnerIds(nominees(1, 3, 2))]).toEqual([1]));
  it("empate devolve todos", () => expect([...winnerIds(nominees(2, 0, 2))]).toEqual([0, 2]));
  it("sem votos ou sem indicados, ninguém", () => {
    expect(winnerIds(nominees(0, 0)).size).toBe(0);
    expect(winnerIds([]).size).toBe(0);
  });
});
