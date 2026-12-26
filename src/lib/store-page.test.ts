import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GOG_PAGE } from "@/test/fixtures/store-pages";
import { fetchStorePage } from "./store-page";

const GOG = "https://www.gog.com/en/game/hades";

function html(body: string, init: ResponseInit = {}) {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
    ...init,
  });
}

function redirect(location: string, status = 302) {
  return new Response(null, { status, headers: { location } });
}

function streamOf(chunks: string[], onPull?: () => void) {
  const encoder = new TextEncoder();
  let index = 0;
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      onPull?.();
      if (index >= chunks.length) return controller.close();
      controller.enqueue(encoder.encode(chunks[index++]));
    },
    cancel() {
      cancelled = true;
    },
  });
  return { stream, wasCancelled: () => cancelled, pulled: () => index };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("fetchStorePage", () => {
  it("lê a página e manda cabeçalhos neutros, sem cookies", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => html(GOG_PAGE));
    const result = await fetchStorePage(GOG, "gog", fetcher);
    expect(result).toMatchObject({ ok: true, finalUrl: GOG });
    const [, init] = fetcher.mock.calls[0];
    expect(init?.redirect).toBe("manual");
    expect(init?.cache).toBe("no-store");
    const headers = init?.headers as Record<string, string>;
    expect(headers["Accept-Language"]).toBe("en-US");
    expect(headers["User-Agent"]).not.toMatch(/fulano/i);
    expect(headers.Cookie).toBeUndefined();
  });

  it("usa pt-BR no Google Play", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => html("<head></head>"));
    await fetchStorePage("https://play.google.com/store/apps/details?id=a.b", "google_play", fetcher);
    expect((fetcher.mock.calls[0][1]?.headers as Record<string, string>)["Accept-Language"]).toBe(
      "pt-BR",
    );
  });

  it("Nintendo: idioma pelo caminho (pt-BR no /pt-br/, en-US no /us/)", async () => {
    const lang = (fetcher: ReturnType<typeof vi.fn<typeof fetch>>) =>
      (fetcher.mock.calls[0][1]?.headers as Record<string, string>)["Accept-Language"];
    const br = vi.fn<typeof fetch>(async () => html("<head></head>"));
    await fetchStorePage("https://www.nintendo.com/pt-br/store/products/x-switch/", "nintendo", br);
    expect(lang(br)).toBe("pt-BR");
    const us = vi.fn<typeof fetch>(async () => html("<head></head>"));
    await fetchStorePage("https://www.nintendo.com/us/store/products/x-switch/", "nintendo", us);
    expect(lang(us)).toBe("en-US");
  });

  it("segue redirecionamento permitido, inclusive relativo", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(redirect("https://gog.com/en/game/hades"))
      .mockResolvedValueOnce(redirect("/pt/game/hades"))
      .mockResolvedValueOnce(html(GOG_PAGE));
    const result = await fetchStorePage(GOG, "gog", fetcher);
    expect(result).toMatchObject({ ok: true, finalUrl: "https://gog.com/pt/game/hades" });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("redirecionamento para host não permitido não faz a segunda requisição", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => redirect("https://evil.example/x"));
    expect(await fetchStorePage(GOG, "gog", fetcher)).toEqual({
      ok: false,
      reason: "redirect_blocked",
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("bloqueia http, credenciais e porta no redirecionamento", async () => {
    for (const target of [
      "http://www.gog.com/x",
      "https://u:p@www.gog.com/x",
      "https://www.gog.com:8443/x",
    ]) {
      const fetcher = vi.fn<typeof fetch>(async () => redirect(target));
      expect(await fetchStorePage(GOG, "gog", fetcher)).toMatchObject({ reason: "redirect_blocked" });
      expect(fetcher).toHaveBeenCalledTimes(1);
    }
  });

  it("recusa de início um host fora da lista da loja, sem requisição", async () => {
    const fetcher = vi.fn<typeof fetch>();
    expect(await fetchStorePage("https://evil.example/", "gog", fetcher)).toMatchObject({
      reason: "redirect_blocked",
    });
    expect(await fetchStorePage("https://store.epicgames.com/x", "epic", fetcher)).toMatchObject({
      reason: "redirect_blocked",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("mais de 3 saltos", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => redirect("/outra"));
    expect(await fetchStorePage(GOG, "gog", fetcher)).toEqual({
      ok: false,
      reason: "too_many_redirects",
    });
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it("timeout e erro de rede", async () => {
    const timeout = vi.fn<typeof fetch>(async () => {
      throw new DOMException("tempo", "TimeoutError");
    });
    expect(await fetchStorePage(GOG, "gog", timeout)).toEqual({ ok: false, reason: "timeout" });
    const network = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await fetchStorePage(GOG, "gog", network)).toEqual({ ok: false, reason: "network" });
  });

  it("status diferente de 200 e conteúdo que não é HTML", async () => {
    expect(
      await fetchStorePage(GOG, "gog", async () => html("x", { status: 404 })),
    ).toEqual({ ok: false, reason: "http" });
    expect(
      await fetchStorePage(
        GOG,
        "gog",
        async () => new Response("{}", { headers: { "content-type": "application/json" } }),
      ),
    ).toEqual({ ok: false, reason: "not_html" });
  });

  it("para de ler no </head> e cancela o corpo", async () => {
    const source = streamOf(["<html><head><title>A</title></HEAD>", "<body>NAO LER</body>", "mais"]);
    const response = new Response(source.stream, {
      status: 200,
      headers: { "content-type": "text/html" },
    });
    const result = await fetchStorePage(GOG, "gog", async () => response);
    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect(result.html).not.toContain("NAO LER");
    expect(source.wasCancelled()).toBe(true);
  });

  it("corta respostas com mais de 1 MB", async () => {
    const big = "a".repeat(100_000);
    const source = streamOf(Array.from({ length: 50 }, () => big));
    const response = new Response(source.stream, {
      status: 200,
      headers: { "content-type": "text/html" },
    });
    const result = await fetchStorePage(GOG, "gog", async () => response);
    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect(result.html.length).toBeLessThanOrEqual(1_100_000);
    expect(source.pulled()).toBeLessThan(50);
    expect(source.wasCancelled()).toBe(true);
  });

  it("cancela o corpo das respostas 3xx", async () => {
    const source = streamOf(["lixo"]);
    const first = new Response(source.stream, { status: 301, headers: { location: "/x" } });
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(html("<head></head>"));
    await fetchStorePage(GOG, "gog", fetcher);
    expect(source.wasCancelled()).toBe(true);
  });
});
