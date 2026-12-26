import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONSENT_PAGE,
  GOG_PAGE,
  ITUNES_EMPTY,
  ITUNES_RESULT,
  NINTENDO_BR_PAGE,
  NINTENDO_PAGE,
  PAGE_STRANGE_IMAGE_HOST,
  PLAY_PAGE,
} from "@/test/fixtures/store-pages";
import { readStoreLink } from "./store-lookup";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const page = (body: string) =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

describe("readStoreLink", () => {
  it("GOG: nome limpo e capa, endereço final", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => page(GOG_PAGE));
    const result = await readStoreLink(
      { store: "gog", url: "https://gog.com/game/hollow_knight", externalId: "hollow_knight" },
      fetcher,
    );
    expect(result).toEqual({
      status: "ok",
      name: "Hollow Knight",
      coverUrl: "https://images.gog-statics.com/abc123_product_card_v2_mobile_slider_639.jpg",
      coverStyle: "wide",
      finalUrl: "https://www.gog.com/en/game/hollow_knight",
      externalId: "hollow_knight",
    });
    expect(fetcher.mock.calls[0][0]).toBe("https://www.gog.com/en/game/hollow_knight");
  });

  it("Google Play: ícone e nome limpo", async () => {
    const result = await readStoreLink(
      {
        store: "google_play",
        url: "https://play.google.com/store/apps/details?id=com.supercell.clashofclans",
        externalId: "com.supercell.clashofclans",
      },
      async () => page(PLAY_PAGE),
    );
    expect(result).toMatchObject({ status: "ok", name: "Clash of Clans", coverStyle: "icon" });
  });

  it("Nintendo EUA", async () => {
    const result = await readStoreLink(
      {
        store: "nintendo",
        url: "https://www.nintendo.com/us/store/products/zelda-totk-switch/",
        externalId: "zelda-totk-switch",
      },
      async () => page(NINTENDO_PAGE),
    );
    expect(result).toMatchObject({
      status: "ok",
      name: "The Legend of Zelda™: Tears of the Kingdom",
      externalId: "zelda-totk-switch",
    });
  });

  it("Nintendo Brasil: nome limpo, capa e endereço /pt-br/", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => page(NINTENDO_BR_PAGE));
    const slug = "the-legend-of-zelda-ocarina-of-time-switch-2";
    const result = await readStoreLink(
      { store: "nintendo", url: `https://www.nintendo.com/pt-br/store/products/${slug}/`, externalId: slug },
      fetcher,
    );
    expect(result).toMatchObject({
      status: "ok",
      name: "The Legend of Zelda: Ocarina of Time – Nintendo Switch 2 Exclusive",
      externalId: slug,
      finalUrl: `https://www.nintendo.com/pt-br/store/products/${slug}/`,
    });
    expect(result.coverUrl).toContain("assets.nintendo.com");
    expect(fetcher.mock.calls[0][0]).toBe(`https://www.nintendo.com/pt-br/store/products/${slug}/`);
  });

  it("Nintendo: redirecionamento para fora de /store/products/ é descartado", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: "https://www.nintendo.com/pt-br/" } }),
      )
      .mockResolvedValueOnce(page(NINTENDO_BR_PAGE));
    const result = await readStoreLink(
      { store: "nintendo", url: "https://www.nintendo.com/pt-br/store/products/x-switch/", externalId: "x-switch" },
      fetcher,
    );
    expect(result).toMatchObject({ status: "unavailable", name: null, coverUrl: null, finalUrl: null });
  });

  it("og:image de host estranho dá nome sem capa (partial)", async () => {
    const result = await readStoreLink(
      { store: "gog", url: "https://www.gog.com/en/game/hades", externalId: "hades" },
      async () => page(PAGE_STRANGE_IMAGE_HOST),
    );
    expect(result).toMatchObject({ status: "partial", name: "Hades", coverUrl: null });
  });

  it("página de consentimento (sem og) é unavailable", async () => {
    const result = await readStoreLink(
      { store: "gog", url: "https://www.gog.com/en/game/hades", externalId: "hades" },
      async () => page(CONSENT_PAGE),
    );
    expect(result).toMatchObject({ status: "unavailable", name: null, coverUrl: null, finalUrl: null });
  });

  it("redirecionamento para fora do caminho de produto é descartado", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: "https://www.gog.com/en/games" } }),
      )
      .mockResolvedValueOnce(page(GOG_PAGE));
    const result = await readStoreLink(
      { store: "gog", url: "https://www.gog.com/en/game/hades", externalId: "hades" },
      fetcher,
    );
    expect(result).toMatchObject({ status: "unavailable", name: null, coverUrl: null });
  });

  it("redirecionamento para host não permitido é unavailable", async () => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(null, { status: 302, headers: { location: "https://consent.google.com/x" } }),
    );
    const result = await readStoreLink(
      { store: "google_play", url: "https://play.google.com/store/apps/details?id=a.b", externalId: "a.b" },
      fetcher,
    );
    expect(result.status).toBe("unavailable");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("App Store", async () => {
    const ok = await readStoreLink(
      { store: "app_store", url: "https://apps.apple.com/us/app/x/id529479190", externalId: "529479190" },
      async () => new Response(ITUNES_RESULT),
    );
    expect(ok).toMatchObject({ status: "ok", name: "Clash of Clans", coverStyle: "icon" });
    const empty = await readStoreLink(
      { store: "app_store", url: "https://apps.apple.com/us/app/x/id1", externalId: "1" },
      async () => new Response(ITUNES_EMPTY),
    );
    expect(empty).toMatchObject({ status: "unavailable", name: null, coverUrl: null });
  });

  it("Steam usa fetchSteamApp e cai na capa padrão", async () => {
    const body = { 620: { success: true, data: { name: "Portal 2" } } };
    const result = await readStoreLink(
      { store: "steam", url: "https://store.steampowered.com/app/620/", externalId: "620" },
      async () => Response.json(body),
    );
    expect(result).toMatchObject({
      status: "ok",
      name: "Portal 2",
      coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg",
      coverStyle: "wide",
    });
    const failed = await readStoreLink(
      { store: "steam", url: "https://store.steampowered.com/app/620/", externalId: "620" },
      async () => new Response("x", { status: 500 }),
    );
    expect(failed).toMatchObject({ status: "unavailable", name: null, coverUrl: null });
  });

  it("lojas manuais ou sem identificador não chamam o fetcher", async () => {
    const fetcher = vi.fn<typeof fetch>();
    for (const link of [
      { store: "epic", url: "https://store.epicgames.com/p/x", externalId: null },
      { store: "other", url: "https://exemplo.com/x", externalId: null },
      { store: "gog", url: "https://www.gog.com/en/games", externalId: null },
      { store: "nintendo", url: "https://www.nintendo.com/pt-br/x", externalId: null },
    ] as const) {
      expect(await readStoreLink(link, fetcher)).toMatchObject({
        status: "manual",
        name: null,
        coverUrl: null,
      });
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("nenhuma função lança quando o fetcher lança", async () => {
    const boom = vi.fn<typeof fetch>(async () => {
      throw new Error("rede");
    });
    for (const link of [
      { store: "steam", url: "https://store.steampowered.com/app/620/", externalId: "620" },
      { store: "gog", url: "https://www.gog.com/en/game/hades", externalId: "hades" },
      { store: "app_store", url: "https://apps.apple.com/br/app/id1", externalId: "1" },
    ] as const) {
      expect((await readStoreLink(link, boom)).status).toBe("unavailable");
    }
  });
});
