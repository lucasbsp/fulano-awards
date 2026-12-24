import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ITUNES_EMPTY, ITUNES_RESULT } from "@/test/fixtures/store-pages";
import { fetchAppStoreApp } from "./app-store";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const NONE = { name: null, artworkUrl: null };

describe("fetchAppStoreApp", () => {
  it("lê nome e ícone, com endereço fixo", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(ITUNES_RESULT));
    const app = await fetchAppStoreApp(529479190, "us", fetcher);
    expect(app).toEqual({
      name: "Clash of Clans",
      artworkUrl: "https://is1-ssl.mzstatic.com/image/thumb/Purple/clash/512x512bb.jpg",
    });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://itunes.apple.com/lookup?id=529479190&country=us");
    expect(init?.redirect).toBe("error");
  });

  it("país inválido vira br", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(ITUNES_RESULT));
    await fetchAppStoreApp(529479190, "../x&id=1", fetcher);
    expect(fetcher.mock.calls[0][0]).toBe("https://itunes.apple.com/lookup?id=529479190&country=br");
  });

  it("resultCount 0, erros HTTP e trackId diferente viram nulos", async () => {
    expect(await fetchAppStoreApp(1, "br", async () => new Response(ITUNES_EMPTY))).toEqual(NONE);
    for (const status of [403, 429, 500]) {
      expect(
        await fetchAppStoreApp(1, "br", async () => new Response("x", { status })),
      ).toEqual(NONE);
    }
    expect(await fetchAppStoreApp(999, "br", async () => new Response(ITUNES_RESULT))).toEqual(NONE);
  });

  it("ícone de host estranho dá só o nome", async () => {
    const body = JSON.stringify({
      results: [{ trackId: 5, trackName: " Jogo ", artworkUrl512: "https://evil.example/a.jpg" }],
    });
    expect(await fetchAppStoreApp(5, "br", async () => new Response(body))).toEqual({
      name: "Jogo",
      artworkUrl: null,
    });
  });

  it("recusa resposta com mais de 1 MB e JSON inválido", async () => {
    const big = "x".repeat(1_000_001);
    expect(await fetchAppStoreApp(1, "br", async () => new Response(big))).toEqual(NONE);
    expect(await fetchAppStoreApp(1, "br", async () => new Response("não é json"))).toEqual(NONE);
  });

  it("não lança quando o fetcher lança", async () => {
    expect(
      await fetchAppStoreApp(1, "br", async () => {
        throw new Error("rede");
      }),
    ).toEqual(NONE);
    expect(await fetchAppStoreApp(Number.NaN, "br", vi.fn())).toEqual(NONE);
  });
});
