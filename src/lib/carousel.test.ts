import { describe, expect, it } from "vitest";
import { initialSlide } from "./carousel";

const items = [{ id: 10 }, { id: 20 }, { id: 30 }];

describe("initialSlide", () => {
  it("abre no jogo votado", () => {
    expect(initialSlide(items, 30)).toBe(2);
  });

  it("abre no começo sem voto", () => {
    expect(initialSlide(items, undefined)).toBe(0);
  });

  it("abre no começo quando o votado não está na lista", () => {
    expect(initialSlide(items, 99)).toBe(0);
    expect(initialSlide([], 10)).toBe(0);
  });
});
