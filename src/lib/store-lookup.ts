// Sugestão de nome e capa a partir do link de uma loja. Só no servidor; nunca lança.
// É só uma sugestão: qualquer falha vira "manual" ou "unavailable".
import "server-only";
import { fetchAppStoreApp } from "@/lib/app-store";
import { parseOpenGraph } from "@/lib/open-graph";
import { steamHeaderUrl } from "@/lib/steam";
import { fetchSteamApp } from "@/lib/steam-store";
import { fetchStorePage } from "@/lib/store-page";
import {
  appStoreCountry,
  type CoverStyle,
  STORES,
  type StoreId,
  validateStoreCover,
} from "@/lib/stores";

export type StoreSuggestion = {
  status: "ok" | "partial" | "unavailable" | "manual";
  name: string | null;
  coverUrl: string | null;
  coverStyle: CoverStyle;
  finalUrl: string | null;
  externalId: string | null;
};

type LinkInput = { store: StoreId; url: string; externalId: string | null };

function build(
  store: StoreId,
  name: string | null,
  coverUrl: string | null,
  finalUrl: string | null,
  externalId: string | null,
  status?: StoreSuggestion["status"],
): StoreSuggestion {
  return {
    status: status ?? (name && coverUrl ? "ok" : name || coverUrl ? "partial" : "unavailable"),
    name,
    coverUrl,
    coverStyle: STORES[store].defaultCoverStyle,
    finalUrl,
    externalId,
  };
}

async function readSteam(link: LinkInput, fetcher?: typeof fetch) {
  const appId = Number(link.externalId);
  if (!Number.isSafeInteger(appId) || appId <= 0) return build("steam", null, null, null, null, "manual");
  const app = await fetchSteamApp(appId, fetcher);
  // Sem rede, a capa padrão da Steam só é sugerida junto com um nome lido.
  const cover = app.headerImage ?? (app.name ? steamHeaderUrl(appId) : null);
  return build("steam", app.name, cover, link.url, link.externalId);
}

async function readAppStore(link: LinkInput, fetcher?: typeof fetch) {
  const id = Number(link.externalId);
  if (!Number.isSafeInteger(id) || id <= 0) return build("app_store", null, null, null, null, "manual");
  const app = await fetchAppStoreApp(id, appStoreCountry(link.url), fetcher);
  return build("app_store", app.name, app.artworkUrl, link.url, link.externalId);
}

async function readOg(link: LinkInput, fetcher?: typeof fetch) {
  const def = STORES[link.store];
  if (!link.externalId || !def.parseId || !def.canonicalUrl) {
    return build(link.store, null, null, null, null, "manual");
  }
  const page = await fetchStorePage(def.canonicalUrl(new URL(link.url), link.externalId), link.store, fetcher);
  if (!page.ok) {
    console.warn("Página de loja indisponível:", link.store, page.reason);
    return build(link.store, null, null, null, null, "unavailable");
  }
  // A página final precisa ser, de novo, a de um produto da própria loja.
  const finalId = def.parseId(new URL(page.finalUrl));
  if (!finalId) {
    console.warn("Página de loja inesperada:", link.store, "fora do caminho de produto");
    return build(link.store, null, null, null, null, "unavailable");
  }
  const og = parseOpenGraph(page.html);
  const name = og.title ? (def.cleanTitle?.(og.title) ?? null) : null;
  const cover = og.image && validateStoreCover(og.image)?.store === link.store ? og.image : null;
  const result = build(link.store, name, cover, page.finalUrl, finalId);
  return result.status === "unavailable"
    ? { ...result, finalUrl: null, externalId: null }
    : result;
}

/** Lê nome e capa de um link de loja. Nunca lança nem acessa a rede em lojas manuais. */
export async function readStoreLink(
  link: LinkInput,
  fetcher?: typeof fetch,
): Promise<StoreSuggestion> {
  try {
    const def = STORES[link.store];
    if (def.read === "manual" || !link.externalId) {
      return build(link.store, null, null, null, null, "manual");
    }
    if (link.store === "steam") return await readSteam(link, fetcher);
    if (link.store === "app_store") return await readAppStore(link, fetcher);
    return await readOg(link, fetcher);
  } catch (error) {
    console.warn("Falha ao ler o link da loja:", link.store, error instanceof Error ? error.name : "erro");
    return build(link.store, null, null, null, null, "unavailable");
  }
}
