import { afterEach, describe, expect, it, vi } from "vitest";

const put = vi.hoisted(() => vi.fn());
vi.mock("@vercel/blob", () => ({ put, del: vi.fn() }));

import { ImageError, saveImage } from "./storage";

/** ICO mínimo: cabeçalho (tipo 1, N imagens) e uma entrada de 16 bytes. */
function ico(type = 1, count = 1, length = 22): File {
  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  view.setUint16(2, type, true);
  view.setUint16(4, count, true);
  return new File([bytes], "icone.ico", { type: "image/x-icon" });
}

afterEach(() => {
  vi.unstubAllEnvs();
  put.mockReset();
});

describe("saveImage com ICO", () => {
  it("aceita um ICO válido só na pasta favicons, pelo conteúdo", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "teste");
    put.mockResolvedValue({ url: "https://x.public.blob.vercel-storage.com/favicons/a.ico" });

    await saveImage(ico(), "favicons");

    expect(put).toHaveBeenCalledWith(
      expect.stringMatching(/^favicons\/[0-9a-f-]+\.ico$/),
      expect.anything(),
      expect.objectContaining({ contentType: "image/x-icon" }),
    );
  });

  it("recusa cursor, ICO sem imagens e arquivo curto", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "teste");
    for (const file of [ico(2), ico(1, 0), ico(1, 1, 10)]) {
      await expect(saveImage(file, "favicons")).rejects.toThrow(
        "Envie uma imagem PNG, JPEG, WebP, AVIF ou ICO.",
      );
    }
    expect(put).not.toHaveBeenCalled();
  });

  it("recusa ICO nas outras pastas, com a mensagem de sempre", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "teste");
    for (const folder of ["covers", "banners", "categories", "logos", "about"] as const) {
      const error = await saveImage(ico(), folder).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ImageError);
      expect((error as Error).message).toBe("Envie uma imagem JPEG, PNG, WebP ou AVIF.");
    }
    expect(put).not.toHaveBeenCalled();
  });
});
