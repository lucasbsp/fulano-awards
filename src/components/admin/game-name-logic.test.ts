import { describe, expect, it } from "vitest";
import {
  comparableName,
  nameWarning,
  needsNameCheck,
  sameGameName,
  visibleSameName,
} from "./game-name-logic";

const ark = { id: 7, name: "ARK: Survival Ascended" };

describe("comparableName / sameGameName", () => {
  it("ignora caixa, acento e espaços extras", () => {
    expect(comparableName("  Ação   É  ")).toBe("acao e");
    expect(sameGameName("ARK:  Survival Ascended", " ark: survival ascended ")).toBe(true);
    expect(sameGameName("Pokémon", "pokemon")).toBe(true);
  });
  it("nome vazio nunca é igual", () => {
    expect(sameGameName("", "")).toBe(false);
    expect(sameGameName("  ", " ")).toBe(false);
  });
  it("nomes diferentes não casam", () => {
    expect(sameGameName("ARK", "ARK 2")).toBe(false);
  });
});

describe("nameWarning", () => {
  it("avisa quando a checagem é do nome atual", () => {
    expect(nameWarning({ name: "ark: survival ascended", match: ark }, "ARK: Survival Ascended")).toEqual(ark);
  });
  it("ignora resposta de outro nome (atrasada)", () => {
    expect(nameWarning({ name: "ARK", match: ark }, "ARK 2")).toBeNull();
  });
  it("sem checagem ou sem jogo igual: nada", () => {
    expect(nameWarning(null, "x")).toBeNull();
    expect(nameWarning({ name: "x", match: null }, "x")).toBeNull();
  });
  it("na edição, o próprio jogo não conta", () => {
    expect(nameWarning({ name: ark.name, match: ark }, ark.name, 7)).toBeNull();
    expect(nameWarning({ name: ark.name, match: ark }, ark.name, 8)).toEqual(ark);
  });
});

describe("needsNameCheck", () => {
  it("nome vazio não consulta", () => {
    expect(needsNameCheck(null, "  ")).toBe(false);
  });
  it("consulta se nunca checou ou se o nome mudou", () => {
    expect(needsNameCheck(null, "ARK")).toBe(true);
    expect(needsNameCheck({ name: "ARK", match: null }, "ARK 2")).toBe(true);
  });
  it("não repete a consulta do mesmo nome", () => {
    expect(needsNameCheck({ name: "ARK", match: null }, " ark ")).toBe(false);
  });
});

describe("visibleSameName", () => {
  it("prefere a checagem por nome", () => {
    expect(visibleSameName(ark, { id: 9, name: "Outro" }, "ARK: Survival Ascended")).toEqual(ark);
  });
  it("usa o da leitura da loja só se o campo ainda tem esse nome", () => {
    expect(visibleSameName(null, ark, "ark: survival ascended")).toEqual(ark);
    expect(visibleSameName(null, ark, "Outro nome")).toBeNull();
  });
});
