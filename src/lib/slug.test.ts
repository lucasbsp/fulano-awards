import { describe, expect, it } from "vitest";
import { MAX_SLUG_LENGTH, slugify } from "./slug";

describe("slugify", () => {
  it("remove acentos, caixa e pontuação", () => {
    expect(slugify("Melhor Direção de Arte!")).toBe("melhor-direcao-de-arte");
    expect(slugify("  Ação & Aventura  ")).toBe("acao-aventura");
    expect(slugify("Jogo do Ano 2026")).toBe("jogo-do-ano-2026");
  });

  it("devolve vazio quando não sobra letra nem número", () => {
    expect(slugify("")).toBe("");
    expect(slugify("!!! ---")).toBe("");
  });

  it("limita o tamanho sem terminar em hífen", () => {
    const slug = slugify(`${"a".repeat(MAX_SLUG_LENGTH - 1)} bcd`);
    expect(slug).toBe("a".repeat(MAX_SLUG_LENGTH - 1));
  });

  it("é idempotente", () => {
    const once = slugify("Melhor Trilha Sonora");
    expect(slugify(once)).toBe(once);
  });
});
