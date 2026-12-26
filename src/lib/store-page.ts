// Leitura segura do HTML de uma página de loja. Só no servidor.
import "server-only";
import { STORES, type StoreId } from "@/lib/stores";

const TIMEOUT_MS = 5000;
const MAX_BYTES = 1_000_000;
const MAX_REDIRECTS = 3;
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export type StorePageResult =
  | { ok: true; html: string; finalUrl: string }
  | {
      ok: false;
      reason:
        | "timeout"
        | "network"
        | "http"
        | "redirect_blocked"
        | "too_many_redirects"
        | "not_html";
    };

const LANGUAGE: Partial<Record<StoreId, string>> = {
  gog: "en-US",
  google_play: "pt-BR",
};

/** Idioma da requisição: por loja, e na Nintendo pelo caminho (/pt-br/ ou /us/). */
function languageFor(store: StoreId, url: URL): string {
  if (store === "nintendo") return /^\/pt-br\//i.test(url.pathname) ? "pt-BR" : "en-US";
  return LANGUAGE[store] ?? "en-US";
}

/** Devolve a URL se for https, sem credenciais, porta padrão e host permitido para a loja. */
function allowedUrl(value: string, store: StoreId): URL | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  if (url.port !== "" && url.port !== "443") return null;
  const hosts = STORES[store].pageHosts ?? [];
  return hosts.includes(url.hostname.toLowerCase()) ? url : null;
}

async function discard(response: Response) {
  try {
    await response.body?.cancel();
  } catch {
    // sem importância
  }
}

/** Lê o corpo até `</head>` ou 1 MB, o que vier primeiro. */
async function readHead(response: Response): Promise<string> {
  const body = response.body;
  if (!body) return "";
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let total = 0;
  let tail = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      const chunk = decoder.decode(value, { stream: true });
      text += chunk;
      if ((tail + chunk).toLowerCase().includes("</head>") || total >= MAX_BYTES) break;
      tail = chunk.slice(-8);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return text;
}

/** Baixa o HTML de uma página de loja. Nunca lança; falhas viram `{ ok: false }`. */
export async function fetchStorePage(
  url: string,
  store: StoreId,
  fetcher: typeof fetch = fetch,
): Promise<StorePageResult> {
  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let current = allowedUrl(url, store);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!current) return { ok: false, reason: "redirect_blocked" };
      const response = await fetcher(current.href, {
        signal,
        cache: "no-store",
        redirect: "manual",
        credentials: "omit",
        headers: {
          Accept: "text/html",
          "Accept-Language": languageFor(store, current),
          "User-Agent": USER_AGENT,
        },
      });

      if (response.status >= 300 && response.status < 400) {
        await discard(response);
        const location = response.headers.get("location");
        if (!location) return { ok: false, reason: "http" };
        if (hop === MAX_REDIRECTS) return { ok: false, reason: "too_many_redirects" };
        let next: string;
        try {
          next = new URL(location, current).href;
        } catch {
          return { ok: false, reason: "redirect_blocked" };
        }
        current = allowedUrl(next, store);
        continue;
      }

      if (response.status !== 200) {
        await discard(response);
        return { ok: false, reason: "http" };
      }
      if (!(response.headers.get("content-type") ?? "").toLowerCase().includes("text/html")) {
        await discard(response);
        return { ok: false, reason: "not_html" };
      }
      const html = await readHead(response);
      return { ok: true, html, finalUrl: current.href };
    }
    return { ok: false, reason: "too_many_redirects" };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return { ok: false, reason: name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
  }
}
