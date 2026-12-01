import { describe, expect, it } from "vitest";
import { mockCatalog } from "./mock-catalog";
import { filterCategories, filterGames, normalizeText } from "./search";

const { categories } = mockCatalog;

describe("normalizeText", () => {
  it("remove acentos, caixa e espaços nas pontas", () => {
    expect(normalizeText("  Ação É  ")).toBe("acao e");
  });
});

describe("filterGames", () => {
  const games = [
    { name: "Ação Total", categories: [{ id: 1 }] },
    { name: "Portal 2", categories: [{ id: 1 }, { id: 2 }] },
    { name: "Celeste", categories: [] },
  ];
  const names = (query: string, filter: "all" | "none" | number) =>
    filterGames(games, query, filter).map((game) => game.name);

  it("busca pelo nome sem acento nem caixa", () => {
    expect(names(" ACAO ", "all")).toEqual(["Ação Total"]);
    expect(names("", "all")).toHaveLength(3);
  });

  it("filtra por categoria, junto com a busca", () => {
    expect(names("", 2)).toEqual(["Portal 2"]);
    expect(names("portal", 1)).toEqual(["Portal 2"]);
    expect(names("celeste", 1)).toEqual([]);
  });

  it('"none" traz os jogos sem categoria', () => {
    expect(names("", "none")).toEqual(["Celeste"]);
  });
});

describe("filterCategories", () => {
  it("sem busca devolve tudo", () => {
    expect(filterCategories(categories, "   ")).toBe(categories);
  });

  it("acha a categoria sem acento e a traz com todos os jogos", () => {
    const result = filterCategories(categories, "TRILHA sonora");
    expect(result.map((category) => category.slug)).toEqual(["melhor-trilha-sonora"]);
    expect(result[0].nominees).toHaveLength(4);
  });

  it("filtra por jogo, mantendo só os que batem", () => {
    const result = filterCategories(categories, "portal");
    expect(result.map((category) => category.slug)).toEqual(["melhor-cooperativo"]);
    expect(result[0].nominees.map((game) => game.name)).toEqual(["Portal 2"]);
  });

  it("devolve vazio quando nada bate", () => {
    expect(filterCategories(categories, "xyzzy")).toEqual([]);
  });
});
