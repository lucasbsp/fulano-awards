// Consulta à loja da Steam (API pública, sem chave). Só no servidor.
import "server-only";
import { z } from "zod";

const MAX_RESPONSE_BYTES = 1_000_000;
const TIMEOUT_MS = 5000;
/** Mesmo limite do campo Nome do jogo. */
const MAX_NAME_LENGTH = 120;

const entrySchema = z.object({
  success: z.literal(true),
  data: z.object({ name: z.string(), header_image: z.unknown().optional() }),
});

export type SteamApp = { name: string | null; headerImage: string | null };

/**
 * Aceita o `header_image` da Steam só se for https, de `*.steamstatic.com`, sem
 * credenciais nem porta e com o caminho do próprio appId; senão `null`.
 */
export function validateHeaderImage(value: unknown, appId: number): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (!url.hostname.endsWith(".steamstatic.com")) return null;
  const prefixes = [`/steam/apps/${appId}/`, `/store_item_assets/steam/apps/${appId}/`];
  if (!prefixes.some((prefix) => url.pathname.startsWith(prefix))) return null;
  return url.href;
}

function parseEntry(json: unknown, appId: number) {
  const key = String(appId);
  const parsed = z.object({ [key]: entrySchema }).safeParse(json);
  return parsed.success ? parsed.data[key].data : null;
}

/** Nome do jogo na resposta de `appdetails`; só lê a chave do próprio appId. */
export function parseAppDetailsName(json: unknown, appId: number): string | null {
  const data = parseEntry(json, appId);
  return data ? data.name.trim().slice(0, MAX_NAME_LENGTH).trim() || null : null;
}

/** Capa (validada) na resposta de `appdetails`. */
export function parseAppDetailsHeader(json: unknown, appId: number): string | null {
  return validateHeaderImage(parseEntry(json, appId)?.header_image, appId);
}

/** Nome do jogo na Steam; qualquer falha vira `null` (o admin digita o nome). */
export async function fetchSteamAppName(
  appId: number,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  return (await fetchSteamApp(appId, fetcher)).name;
}

/** Nome e capa do jogo na Steam; qualquer falha vira `null` nos dois campos. */
export async function fetchSteamApp(
  appId: number,
  fetcher: typeof fetch = fetch,
): Promise<SteamApp> {
  // Endereço fixo: do que a pessoa digitou só entra o número.
  const url = `https://store.steampowered.com/api/appdetails?appids=${appId}&filters=basic&l=brazilian`;
  try {
    const response = await fetcher(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (Number(response.headers.get("content-length")) > MAX_RESPONSE_BYTES) {
      throw new Error("resposta grande demais");
    }
    const text = await response.text();
    if (Buffer.byteLength(text) > MAX_RESPONSE_BYTES) throw new Error("resposta grande demais");
    const json: unknown = JSON.parse(text);
    return {
      name: parseAppDetailsName(json, appId),
      headerImage: parseAppDetailsHeader(json, appId),
    };
  } catch (error) {
    console.warn("Não foi possível consultar o jogo na Steam:", appId, error);
    return { name: null, headerImage: null };
  }
}
