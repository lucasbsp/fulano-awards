// Puro, sem dependências: contrato da área "Sobre" (divulgação de quem hospeda o
// site), usado no banco, na validação, no admin e nas páginas públicas.
//
// CONTRATO PARA AS PÁGINAS PÚBLICAS:
//   - `getPublicAbout()` (src/lib/queries.ts) devolve `AboutSettingsDTO` ou `null`.
//     `null` = área inativa: não renderize nada e o site fica como estava.
//   - `isAboutActive` é a regra única: `enabled` e nome preenchido.
//   - Os URLs do DTO já foram saneados na leitura (https ou /uploads/...).

export type AboutPlacement = "card" | "strip";
export type AvatarShape = "round" | "square";

export const ABOUT_PLACEMENTS: AboutPlacement[] = ["card", "strip"];

export const MAX_ABOUT_NAME_LENGTH = 60;
export const MAX_ABOUT_TAGLINE_LENGTH = 120;
export const MAX_ABOUT_BIO_LENGTH = 3000;
export const MAX_ABOUT_BUTTON_LABEL_LENGTH = 40;
export const MAX_ABOUT_LINKS = 8;
export const MAX_ABOUT_WORKS = 6;
export const MAX_ABOUT_WORK_TITLE_LENGTH = 60;
export const MAX_ABOUT_WORK_DESCRIPTION_LENGTH = 140;
export const MAX_ABOUT_URL_LENGTH = 500;
export const DEFAULT_WORK_BUTTON_LABEL = "Ver";

/** Como a linha é gravada (jsonb). */
export type StoredAboutLink = { label: string; url: string };
export type StoredAboutWork = {
  title: string;
  description: string;
  imageUrl: string | null;
  url: string;
  buttonLabel: string | null;
};

/** A área só aparece com o interruptor ligado e um nome preenchido. */
export function isAboutActive(
  settings: { enabled: boolean; displayName: string | null | undefined } | null | undefined,
): boolean {
  return Boolean(settings?.enabled && settings.displayName?.trim());
}

/** Endereço `https://` completo, sem espaços nem usuário/senha; senão `null`. */
export function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || text.length > MAX_ABOUT_URL_LENGTH || /\s/.test(text)) return null;
  if (!/^https:\/\//i.test(text) || !URL.canParse(text)) return null;
  const url = new URL(text);
  if (url.username || url.password) return null;
  return url.href.length > MAX_ABOUT_URL_LENGTH ? null : url.href;
}

/** Nome dos campos de imagem de cada destaque: `workImage_<chave>Mode|Url|File`. */
export const workImageField = (key: string) => `workImage_${key}`;
