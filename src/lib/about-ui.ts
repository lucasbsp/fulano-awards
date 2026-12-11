// Puro: ajudantes de apresentação da área "Sobre" (ícone do link e monograma).

export type LinkIconKind = "youtube" | "twitch" | "instagram" | "site" | "link";

const DOMAINS: [LinkIconKind, string[]][] = [
  ["youtube", ["youtube.com", "youtu.be"]],
  ["twitch", ["twitch.tv"]],
  ["instagram", ["instagram.com", "instagr.am"]],
];

/** Endereço de uma página inicial (sem caminho, busca nem âncora). */
function isHomePage(url: URL): boolean {
  return (url.pathname === "" || url.pathname === "/") && !url.search && !url.hash;
}

/**
 * Ícone do link, pelo domínio. Redes conhecidas têm o seu; o endereço principal de
 * qualquer outro domínio é "site" (globo); o resto (ou endereço inválido) é "link".
 */
export function linkIconKind(value: string): LinkIconKind {
  if (!URL.canParse(value)) return "link";
  const url = new URL(value);
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  for (const [kind, domains] of DOMAINS) {
    if (domains.some((domain) => host === domain || host.endsWith(`.${domain}`))) return kind;
  }
  return isHomePage(url) ? "site" : "link";
}

/** Domínio sem "www.", para mostrar sob o rótulo do link. Vazio se o endereço for inválido. */
export function displayHost(value: string): string {
  if (!URL.canParse(value)) return "";
  return new URL(value).hostname.replace(/^www\./i, "");
}

/** Até duas letras para o monograma: primeira e última palavra do nome. */
export function aboutInitials(name: string): string {
  const words = name
    .split(/\s+/)
    .map((word) => Array.from(word).find((char) => /[\p{L}\p{N}]/u.test(char)))
    .filter((char): char is string => Boolean(char));
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? words[0] : words[0] + words[words.length - 1];
  return letters.toLocaleUpperCase("pt-BR");
}
