// Consulta à loja da Steam (API pública, sem chave). Só no servidor.
import "server-only";
import { z } from "zod";

const MAX_RESPONSE_BYTES = 1_000_000;
const TIMEOUT_MS = 5000;
/** Mesmo limite do campo Nome do jogo. */
const MAX_NAME_LENGTH = 120;

const entrySchema = z.object({
  success: z.literal(true),
  data: z.object({ name: z.string() }),
});

/** Nome do jogo na resposta de `appdetails`; só lê a chave do próprio appId. */
export function parseAppDetailsName(json: unknown, appId: number): string | null {
  const key = String(appId);
  const parsed = z.object({ [key]: entrySchema }).safeParse(json);
  if (!parsed.success) return null;
  return parsed.data[key].data.name.trim().slice(0, MAX_NAME_LENGTH).trim() || null;
}

/** Nome do jogo na Steam; qualquer falha vira `null` (o admin digita o nome). */
export async function fetchSteamAppName(
  appId: number,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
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
    return parseAppDetailsName(JSON.parse(text), appId);
  } catch (error) {
    console.warn("Não foi possível consultar o jogo na Steam:", appId, error);
    return null;
  }
}
