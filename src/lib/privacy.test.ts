import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRIVACY_TEXT,
  MAX_PRIVACY_TEXT_LENGTH,
  normalizePrivacyText,
  parsePrivacyText,
} from "./privacy";

describe("parsePrivacyText", () => {
  it("separa subtítulos, listas e parágrafos", () => {
    const text = "Abertura\nem duas linhas.\n\n## Título\n\n- um\n- dois\n\nFim.";
    expect(parsePrivacyText(text)).toEqual([
      { type: "paragraph", text: "Abertura em duas linhas." },
      { type: "heading", text: "Título" },
      { type: "list", items: ["um", "dois"] },
      { type: "paragraph", text: "Fim." },
    ]);
  });

  it("funciona com CRLF e sem linha em branco entre tipos diferentes", () => {
    expect(parsePrivacyText("## A\r\ntexto\r\n- item\r\nmais")).toEqual([
      { type: "heading", text: "A" },
      { type: "paragraph", text: "texto" },
      { type: "list", items: ["item"] },
      { type: "paragraph", text: "mais" },
    ]);
  });

  it("linha em branco separa listas", () => {
    expect(parsePrivacyText("- um\n\n- dois")).toEqual([
      { type: "list", items: ["um"] },
      { type: "list", items: ["dois"] },
    ]);
  });

  it("mantém HTML e marcas incompletas como texto", () => {
    expect(parsePrivacyText("<script>alert(1)</script>\n\n##sem espaço\n\n-5 graus")).toEqual([
      { type: "paragraph", text: "<script>alert(1)</script>" },
      { type: "paragraph", text: "##sem espaço" },
      { type: "paragraph", text: "-5 graus" },
    ]);
  });

  it("texto vazio não gera blocos", () => {
    expect(parsePrivacyText(" \n\n ")).toEqual([]);
  });
});

describe("DEFAULT_PRIVACY_TEXT", () => {
  it("já está normalizado, cabe no limite e não traz e-mail", () => {
    expect(normalizePrivacyText(DEFAULT_PRIVACY_TEXT)).toBe(DEFAULT_PRIVACY_TEXT);
    expect(DEFAULT_PRIVACY_TEXT.length).toBeLessThanOrEqual(MAX_PRIVACY_TEXT_LENGTH);
    expect(DEFAULT_PRIVACY_TEXT).not.toContain("@");
    expect(
      parsePrivacyText(DEFAULT_PRIVACY_TEXT).filter((block) => block.type === "heading"),
    ).toHaveLength(4);
  });
});
