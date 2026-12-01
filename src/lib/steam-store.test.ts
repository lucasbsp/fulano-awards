import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchSteamAppName, parseAppDetailsName } from "./steam-store";

const details = (name: string, appId = 620) => ({ [appId]: { success: true, data: { name } } });

function fetcherFor(response: () => Response) {
  return vi.fn<typeof fetch>(async () => response());
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseAppDetailsName", () => {
  it("lê só a chave do appId", () => {
    expect(parseAppDetailsName(details("Portal 2"), 620)).toBe("Portal 2");
    expect(parseAppDetailsName(details("Portal 2"), 400)).toBeNull();
  });

  it("recusa nome vazio e formatos inesperados", () => {
    expect(parseAppDetailsName(details("   "), 620)).toBeNull();
    expect(parseAppDetailsName(null, 620)).toBeNull();
    expect(parseAppDetailsName({ 620: { success: true, data: [] } }, 620)).toBeNull();
  });
});

describe("fetchSteamAppName", () => {
  it("devolve o nome sem espaços nas pontas, consultando um endereço fixo", async () => {
    const fetcher = fetcherFor(() => Response.json(details("  Portal 2  ")));
    expect(await fetchSteamAppName(620, fetcher)).toBe("Portal 2");

    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe(
      "https://store.steampowered.com/api/appdetails?appids=620&filters=basic&l=brazilian",
    );
    expect(options).toMatchObject({ cache: "no-store", redirect: "error" });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });

  it("corta o nome em 120 caracteres", async () => {
    const fetcher = fetcherFor(() => Response.json(details("x".repeat(200))));
    expect(await fetchSteamAppName(620, fetcher)).toHaveLength(120);
  });

  it.each([
    ["success false", () => Response.json({ 620: { success: false } })],
    ["JSON inválido", () => new Response("<html>")],
    ["429", () => new Response("", { status: 429 })],
    ["resposta grande demais", () => new Response(" ".repeat(1_000_001))],
  ])("devolve null com %s", async (_label, response) => {
    expect(await fetchSteamAppName(620, fetcherFor(response))).toBeNull();
  });

  it("devolve null quando o tempo acaba", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });
    expect(await fetchSteamAppName(620, fetcher)).toBeNull();
  });
});
