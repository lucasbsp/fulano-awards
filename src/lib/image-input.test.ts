import { describe, expect, it } from "vitest";
import {
  TOTAL_FILES_MESSAGE,
  filesError,
  isStoredImageUrl,
  localUploadPath,
  parseImageLink,
  readImageRequest,
  safeImageSrc,
  totalFileBytes,
} from "./image-input";

const stored = "/uploads/logos/0f8b2c1a-1111-2222-3333-444455556666.png";

function form(entries: Record<string, string | File>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.append(key, value);
  return data;
}

describe("parseImageLink", () => {
  it("aceita https, inclusive SVG", () => {
    expect(parseImageLink("  https://exemplo.com/logo.svg ")).toEqual({
      ok: true,
      url: "https://exemplo.com/logo.svg",
    });
  });

  it.each([
    "",
    "http://exemplo.com/a.png",
    "//exemplo.com/a.png",
    "/uploads/a.png",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "https://usuario:senha@exemplo.com/a.png",
    "https://usuario@exemplo.com/a.png",
    "https://loja.public.blob.vercel-storage.com/covers/a.png",
    `https://exemplo.com/${"a".repeat(500)}`,
  ])("recusa %j", (value) => {
    expect(parseImageLink(value).ok).toBe(false);
  });
});

describe("imagens nossas", () => {
  it("reconhece uploads locais e do Blob", () => {
    expect(isStoredImageUrl(stored)).toBe(true);
    expect(isStoredImageUrl("/uploads/antiga-1.jpg")).toBe(true);
    expect(isStoredImageUrl("https://x.public.blob.vercel-storage.com/banners/a.png")).toBe(true);
    expect(isStoredImageUrl("https://exemplo.com/a.png")).toBe(false);
  });

  it("não deixa o caminho sair de public/uploads", () => {
    expect(localUploadPath(stored)).toBe("logos/0f8b2c1a-1111-2222-3333-444455556666.png");
    expect(localUploadPath("/uploads/../../.env.local")).toBeNull();
    expect(localUploadPath("/uploads/logos/../a.png")).toBeNull();
    expect(localUploadPath("/uploads/outra/a.png")).toBeNull();
    expect(localUploadPath("/uploads/favicons/0f8b2c1a-1111-2222-3333-444455556666.png")).toBe(
      "favicons/0f8b2c1a-1111-2222-3333-444455556666.png",
    );
  });

  it("aceita .ico só em uploads da pasta favicons", () => {
    const id = "0f8b2c1a-1111-2222-3333-444455556666";
    expect(isStoredImageUrl(`/uploads/favicons/${id}.ico`)).toBe(true);
    expect(localUploadPath(`/uploads/favicons/${id}.ico`)).toBe(`favicons/${id}.ico`);
    expect(safeImageSrc(`/uploads/favicons/${id}.ico`)).toBe(`/uploads/favicons/${id}.ico`);
    for (const folder of ["covers", "banners", "categories", "logos", "about"]) {
      expect(isStoredImageUrl(`/uploads/${folder}/${id}.ico`)).toBe(false);
    }
    expect(isStoredImageUrl(`/uploads/${id}.ico`)).toBe(false);
  });

  it("aceita link https para .ico", () => {
    expect(parseImageLink("https://exemplo.com/favicon.ico")).toEqual({
      ok: true,
      url: "https://exemplo.com/favicon.ico",
    });
  });

  it("só usa como src https ou upload local", () => {
    expect(safeImageSrc(stored)).toBe(stored);
    expect(safeImageSrc("https://exemplo.com/a.png")).toBe("https://exemplo.com/a.png");
    expect(safeImageSrc("http://exemplo.com/a.png")).toBeNull();
    expect(safeImageSrc("qualquer coisa")).toBeNull();
    expect(safeImageSrc(null)).toBeNull();
  });
});

describe("totalFileBytes", () => {
  it("soma só os arquivos", () => {
    const data = form({
      siteName: "texto que não conta",
      logoFile: new File(["abc"], "a.png"),
      bannerFile: new File(["defgh"], "b.png"),
    });
    expect(totalFileBytes(data)).toBe(8);
    expect(totalFileBytes(new FormData())).toBe(0);
  });
});

describe("filesError", () => {
  it("aceita arquivos dentro do limite", () => {
    const data = form({ a: new File(["abc"], "a.png"), b: new File(["de"], "b.png") });
    expect(filesError(data, 10)).toBeNull();
    expect(filesError(new FormData(), 10)).toBeNull();
  });

  it("recusa um arquivo maior que o limite", () => {
    const data = form({ nome: "x", a: new File(["abcdefghijk"], "a.png") });
    expect(filesError(data, 10)).toBe("A imagem deve ter no máximo 4 MB.");
  });

  it("recusa quando só a soma passa do limite", () => {
    const data = form({ a: new File(["abcdef"], "a.png"), b: new File(["ghijkl"], "b.png") });
    expect(filesError(data, 10)).toBe(TOTAL_FILES_MESSAGE);
  });
});

describe("readImageRequest", () => {
  it("sem o campo mantém a atual; nenhuma limpa", () => {
    expect(readImageRequest(form({}), "logo", stored)).toEqual({ kind: "url", url: stored });
    expect(readImageRequest(form({ logoMode: "none" }), "logo", stored)).toEqual({
      kind: "url",
      url: null,
    });
  });

  it("grava o link válido e recusa o inválido", () => {
    const ok = form({ logoMode: "link", logoUrl: "https://exemplo.com/a.png" });
    expect(readImageRequest(ok, "logo", null)).toEqual({
      kind: "url",
      url: "https://exemplo.com/a.png",
    });
    const bad = form({ logoMode: "link", logoUrl: "http://exemplo.com/a.png" });
    expect(readImageRequest(bad, "logo", null).kind).toBe("error");
  });

  it("envio sem arquivo só mantém um arquivo já enviado", () => {
    const data = form({ logoMode: "upload" });
    expect(readImageRequest(data, "logo", stored)).toEqual({ kind: "url", url: stored });
    expect(readImageRequest(data, "logo", "https://exemplo.com/a.png").kind).toBe("error");
    expect(readImageRequest(data, "logo", null).kind).toBe("error");
  });

  it("devolve o arquivo escolhido", () => {
    const file = new File(["x"], "a.png", { type: "image/png" });
    expect(readImageRequest(form({ logoMode: "upload", logoFile: file }), "logo", null).kind).toBe(
      "file",
    );
  });

  it("recusa modo desconhecido", () => {
    expect(readImageRequest(form({ logoMode: "x" }), "logo", null).kind).toBe("error");
  });
});
