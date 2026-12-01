import { describe, expect, it } from "vitest";
import {
  categoryShades,
  contrastRatio,
  editionTones,
  mix,
  normalizeHex,
  primaryColorCss,
  readableTextOn,
} from "./colors";

describe("normalizeHex", () => {
  it("aceita #rrggbb e grava em minúsculas", () => {
    expect(normalizeHex("#FFD979")).toBe("#ffd979");
  });

  it.each(["#fff", "ffd979", "#gggggg", "#ffd979;}", "red", "url(x)", "", null, 5])(
    "recusa %j",
    (value) => {
      expect(normalizeHex(value)).toBeNull();
    },
  );
});

describe("contraste e mistura", () => {
  it("calcula a razão do WCAG", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1);
  });

  it("mistura canal a canal", () => {
    expect(mix("#ffffff", "#000000", 0.5)).toBe("#808080");
    expect(mix("#123456", "#000000", 0)).toBe("#123456");
  });

  it("escolhe o texto pelo maior contraste", () => {
    expect(readableTextOn("#ffd979")).toBe("#111111");
    expect(readableTextOn("#1d3f8f")).toBe("#ffffff");
  });
});

describe("categoryShades", () => {
  it.each(["#ffffff", "#ffd979", "#eb6786", "#000000", "#00ff00"])(
    "mantém o texto branco legível na caixa de %s",
    (band) => {
      const { card, edge } = categoryShades(band);
      expect(contrastRatio(card, "#ffffff")).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(edge, "#ffffff")).toBeGreaterThanOrEqual(7);
    },
  );
});

describe("editionTones", () => {
  it("sem cor usa os tons originais", () => {
    expect(editionTones(null)).toEqual({ fill: "#e96f7e", outline: "#4d1030", label: "#33081f" });
  });

  it.each(["#000000", "#102040", "#ffffff", "#ffd979", "#777777"])(
    "mantém contorno e etiqueta distintos de %s",
    (accent) => {
      const { fill, outline, label } = editionTones(accent);
      expect(contrastRatio(fill, outline)).toBeGreaterThan(2.4);
      expect(contrastRatio(fill, label)).toBeGreaterThan(4);
    },
  );
});

describe("primaryColorCss", () => {
  it("define as variáveis com o texto legível", () => {
    const css = primaryColorCss("#1D3F8F");
    expect(css).toContain("--primary:#1d3f8f;");
    expect(css).toContain("--primary-foreground:#ffffff;");
  });

  it("não gera CSS para valores inválidos", () => {
    expect(primaryColorCss("#fff;}body{display:none")).toBeNull();
    expect(primaryColorCss("</style><script>")).toBeNull();
    expect(primaryColorCss(null)).toBeNull();
  });
});
