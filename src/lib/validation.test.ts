import { describe, expect, it } from "vitest";
import { DEFAULT_PRIVACY_TEXT, MAX_PRIVACY_TEXT_LENGTH } from "./privacy";
import {
  aboutSchema,
  categoryOrderSchema,
  editionSchema,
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
  const empty = { siteName: "", primaryColor: "" };

  it("campos vazios viram padrão", () => {
    expect(identitySchema.parse(empty)).toEqual({ siteName: null, primaryColor: null });
  });

  it("normaliza a cor primária e recusa formato inválido", () => {
    expect(identitySchema.parse({ ...empty, primaryColor: "#AABBCC" })).toMatchObject({
      primaryColor: "#aabbcc",
    });
    expect(identitySchema.safeParse({ ...empty, primaryColor: "red" }).success).toBe(false);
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

describe("editionSchema (cor do banner)", () => {
  const base = { name: "Edição", year: "2026", accentColor: "", bannerColor: "" };

  it("cor vazia vira null e a válida é normalizada", () => {
    expect(editionSchema.parse(base).bannerColor).toBeNull();
    expect(editionSchema.parse({ ...base, bannerColor: "#AABBCC" }).bannerColor).toBe("#aabbcc");
  });

  it("recusa cor inválida", () => {
    expect(editionSchema.safeParse({ ...base, bannerColor: "azul" }).success).toBe(false);
  });
});

describe("aboutSchema", () => {
  const base = {
    enabled: false,
    placement: "card",
    displayName: "",
    tagline: "",
    avatarShape: "round",
    bio: "",
    primaryButtonLabel: "",
    primaryButtonUrl: "",
    links: [],
    works: [],
  };
  const work = { title: "Jogo", description: "", url: "https://exemplo.com", buttonLabel: "" };
  const issuePaths = (input: unknown) => {
    const result = aboutSchema.safeParse(input);
    return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
  };

  it("aceita o padrão (desligado e vazio) e normaliza os textos", () => {
    expect(aboutSchema.safeParse(base).success).toBe(true);
    const parsed = aboutSchema.parse({
      ...base,
      enabled: true,
      displayName: "  Fulano   da  Silva ",
      bio: "a\r\n\r\nb\n",
      links: [{ label: " YouTube ", url: " https://youtube.com/@x " }],
      works: [work],
    });
    expect(parsed.displayName).toBe("Fulano da Silva");
    expect(parsed.bio).toBe("a\n\nb");
    expect(parsed.links[0]).toEqual({ label: "YouTube", url: "https://youtube.com/@x" });
    expect(parsed.works[0].buttonLabel).toBeNull();
  });

  it("recusa endereços que não sejam https", () => {
    for (const url of ["http://a.com", "javascript:alert(1)", "data:text/html,x", "mailto:a@b.com", "a.com"]) {
      expect(issuePaths({ ...base, links: [{ label: "x", url }] })).toEqual(["links.0.url"]);
      expect(issuePaths({ ...base, works: [{ ...work, url }] })).toEqual(["works.0.url"]);
      expect(issuePaths({ ...base, primaryButtonLabel: "Ir", primaryButtonUrl: url })).toEqual([
        "primaryButtonUrl",
      ]);
    }
  });

  it("limita links (8) e destaques (6)", () => {
    const link = { label: "x", url: "https://a.com" };
    expect(aboutSchema.safeParse({ ...base, links: Array(8).fill(link) }).success).toBe(true);
    expect(issuePaths({ ...base, links: Array(9).fill(link) })).toEqual(["links"]);
    expect(aboutSchema.safeParse({ ...base, works: Array(6).fill(work) }).success).toBe(true);
    expect(issuePaths({ ...base, works: Array(7).fill(work) })).toEqual(["works"]);
  });

  it("ligada exige nome; botão principal exige texto e endereço juntos", () => {
    expect(issuePaths({ ...base, enabled: true })).toEqual(["displayName"]);
    expect(issuePaths({ ...base, primaryButtonLabel: "Ir" })).toEqual(["primaryButtonUrl"]);
    expect(issuePaths({ ...base, primaryButtonUrl: "https://a.com" })).toEqual([
      "primaryButtonLabel",
    ]);
  });

  it("respeita os limites de tamanho", () => {
    expect(issuePaths({ ...base, displayName: "a".repeat(61) })).toEqual(["displayName"]);
    expect(issuePaths({ ...base, tagline: "a".repeat(121) })).toEqual(["tagline"]);
    expect(issuePaths({ ...base, bio: "a".repeat(3001) })).toEqual(["bio"]);
    expect(issuePaths({ ...base, works: [{ ...work, description: "a".repeat(141) }] })).toEqual([
      "works.0.description",
    ]);
  });
});
