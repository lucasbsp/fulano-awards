// Consulta ao iTunes Lookup (App Store). Só no servidor; nunca lança.
import "server-only";
import { z } from "zod";
import { validateStoreCover } from "@/lib/stores";

const TIMEOUT_MS = 5000;
const MAX_RESPONSE_BYTES = 1_000_000;
const MAX_NAME_LENGTH = 120;

export type AppStoreApp = { name: string | null; artworkUrl: string | null };

const responseSchema = z.object({
  results: z
    .array(
      z.object({
        trackId: z.number(),
        trackName: z.unknown().optional(),
        artworkUrl512: z.unknown().optional(),
      }),
    )
    .min(1),
});

async function readLimited(response: Response): Promise<string> {
  if (Number(response.headers.get("content-length")) > MAX_RESPONSE_BYTES) {
    throw new Error("resposta grande demais");
  }
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) throw new Error("resposta grande demais");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return text;
}

/** Nome e ícone de um app na App Store; qualquer falha vira `null` nos dois campos. */
export async function fetchAppStoreApp(
  id: number,
  country: string,
  fetcher: typeof fetch = fetch,
): Promise<AppStoreApp> {
  const empty: AppStoreApp = { name: null, artworkUrl: null };
  try {
    if (!Number.isSafeInteger(id) || id <= 0) return empty;
    const cc = /^[a-z]{2}$/.test(country) ? country : "br";
    // Endereço fixo: da pessoa só entram o número e o país (2 letras).
    const response = await fetcher(`https://itunes.apple.com/lookup?id=${id}&country=${cc}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new Error(`HTTP ${response.status}`);
    }
    const parsed = responseSchema.safeParse(JSON.parse(await readLimited(response)));
    if (!parsed.success) return empty;
    const first = parsed.data.results[0];
    if (first.trackId !== id) return empty;
    const name =
      typeof first.trackName === "string"
        ? first.trackName.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim() || null
        : null;
    const artwork = first.artworkUrl512;
    const cover = validateStoreCover(artwork)?.store === "app_store" ? (artwork as string) : null;
    return { name, artworkUrl: cover };
  } catch (error) {
    console.warn("Não foi possível consultar o app na App Store:", error);
    return empty;
  }
}
