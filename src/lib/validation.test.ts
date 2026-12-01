import { describe, expect, it } from "vitest";
import { DEFAULT_PRIVACY_TEXT, MAX_PRIVACY_TEXT_LENGTH } from "./privacy";
import {
  categoryOrderSchema,
  identitySchema,
  privacySchema,
  safeCallbackUrl,
} from "./validation";

describe("privacySchema", () => {
  const empty = { contactEmail: "", body: "" };

  it("campos vazios e o texto padrão viram null", () => {
    expect(privacySchema.parse(empty)).toEqual({ contactEmail: null, body: null });
    const crlf = `  ${DEFAULT_PRIVACY_TEXT.replaceAll("\n", "\r\n")}\r\n`;
    expect(privacySchema.parse({ ...empty, body: crlf }).body).toBeNull();
  });

  it("normaliza o e-mail e o texto", () => {
    expect(
      privacySchema.parse({ contactEmail: " Contato@Exemplo.com ", body: "a\r\n\r\nb\n" }),
    ).toEqual({ contactEmail: "contato@exemplo.com", body: "a\n\nb" });
  });

  it("recusa e-mail inválido e texto acima do limite", () => {
    for (const contactEmail of ["contato", "a@exemplo.com?bcc=b@exemplo.com"]) {
      expect(privacySchema.safeParse({ ...empty, contactEmail }).success).toBe(false);
    }
    const max = "a".repeat(MAX_PRIVACY_TEXT_LENGTH);
    expect(privacySchema.safeParse({ ...empty, body: max }).success).toBe(true);
    expect(privacySchema.safeParse({ ...empty, body: `${max}a` }).success).toBe(false);
  });
});

describe("categoryOrderSchema", () => {
  it("aceita ids distintos e recusa repetidos ou lista vazia", () => {
    expect(categoryOrderSchema.safeParse([3, 1, 2]).success).toBe(true);
    expect(categoryOrderSchema.safeParse([1, 2, 1]).success).toBe(false);
    expect(categoryOrderSchema.safeParse([]).success).toBe(false);
  });
});

describe("identitySchema", () => {
  const empty = { siteName: "", primaryColor: "", editionId: "", accentColor: "" };

  it("campos vazios viram padrão e a edição é opcional", () => {
    expect(identitySchema.parse(empty)).toEqual({
      siteName: null,
      primaryColor: null,
      accentColor: null,
    });
  });

  it("lê a edição e normaliza a cor dela", () => {
    const parsed = identitySchema.parse({ ...empty, editionId: "7", accentColor: "#AABBCC" });
    expect(parsed).toMatchObject({ editionId: 7, accentColor: "#aabbcc" });
    expect(identitySchema.safeParse({ ...empty, accentColor: "red" }).success).toBe(false);
  });
});

describe("safeCallbackUrl", () => {
  it("aceita caminho interno, inclusive com #categoria", () => {
    expect(safeCallbackUrl("/#jogo-do-ano")).toBe("/#jogo-do-ano");
    expect(safeCallbackUrl("/admin")).toBe("/admin");
  });

  it.each(["//evil.com", "https://evil.com", "/\\evil.com", "/a\nb", "", null])(
    "recusa %j",
    (value) => {
      expect(safeCallbackUrl(value)).toBe("/");
    },
  );
});
