// Leitura das tags Open Graph de um HTML (só o <head>). Função pura; nunca lança.

export type OpenGraph = { title?: string; image?: string };

const ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  lt: "<",
  gt: ">",
  apos: "'",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const code =
        body[1] === "x" || body[1] === "X"
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10);
      try {
        return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
      } catch {
        return whole;
      }
    }
    return ENTITIES[body.toLowerCase()] ?? whole;
  });
}

const META_TAG = /<meta\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
const ATTRIBUTE = /([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;

/** Devolve `og:title` e `og:image` (se existirem) das tags `<meta>` do `<head>`. */
export function parseOpenGraph(html: string): OpenGraph {
  const result: OpenGraph = {};
  try {
    const end = html.search(/<\/head\s*>/i);
    const head = end === -1 ? html : html.slice(0, end);
    for (const tag of head.matchAll(META_TAG)) {
      const attributes = new Map<string, string>();
      for (const attribute of tag[1].matchAll(ATTRIBUTE)) {
        const name = attribute[1].toLowerCase();
        if (!attributes.has(name)) {
          attributes.set(name, attribute[2] ?? attribute[3] ?? attribute[4] ?? "");
        }
      }
      const key = (attributes.get("property") ?? attributes.get("name") ?? "").trim().toLowerCase();
      const content = attributes.get("content");
      if (content === undefined) continue;
      const value = decodeEntities(content).trim();
      if (!value) continue;
      if (key === "og:title" && result.title === undefined) result.title = value;
      if (key === "og:image" && result.image === undefined) result.image = value;
    }
  } catch {
    return {};
  }
  return result;
}
