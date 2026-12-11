// Imagem escolhida no admin: nenhuma, link ou arquivo. Puro: usado no servidor
// (validação) e no navegador (prévia).

export type ImageFolder = "covers" | "banners" | "categories" | "logos" | "favicons" | "about";

export type ImageMode = "none" | "link" | "upload";

export const MAX_IMAGE_URL_LENGTH = 500;

/** O limite de 4 MB vale para o envio inteiro, não só para cada arquivo. */
export const TOTAL_FILES_MESSAGE =
  "Os arquivos somados passam de 4 MB. Salve uma imagem de cada vez.";

/** Soma dos arquivos de um formulário. */
export function totalFileBytes(formData: FormData): number {
  let total = 0;
  for (const value of formData.values()) {
    if (value instanceof File) total += value.size;
  }
  return total;
}

/**
 * Mensagem de erro se algum arquivo do formulário passa do limite, ou se a soma passa;
 * `null` se está tudo certo. Usada para barrar o envio no navegador.
 */
export function filesError(formData: FormData, maxBytes: number): string | null {
  for (const value of formData.values()) {
    if (value instanceof File && value.size > maxBytes) {
      return "A imagem deve ter no máximo 4 MB.";
    }
  }
  return totalFileBytes(formData) > maxBytes ? TOTAL_FILES_MESSAGE : null;
}

// ICO só vale na pasta favicons (ícone do site).
const LOCAL_UPLOAD =
  /^\/uploads\/(?:(?:covers|banners|categories|logos|favicons|about)\/)?[A-Za-z0-9-]+\.(?:jpg|png|webp|avif)$|^\/uploads\/favicons\/[A-Za-z0-9-]+\.ico$/;

function isBlobHost(hostname: string): boolean {
  return hostname.endsWith(".blob.vercel-storage.com");
}

/** Arquivo que nós gravamos (disco no dev, Vercel Blob em produção). */
export function isStoredImageUrl(url: string): boolean {
  if (LOCAL_UPLOAD.test(url)) return true;
  if (!URL.canParse(url)) return false;
  const parsed = new URL(url);
  return parsed.protocol === "https:" && isBlobHost(parsed.hostname);
}

/** Caminho do arquivo local dentro de `public/uploads`, ou `null`. */
export function localUploadPath(url: string): string | null {
  return LOCAL_UPLOAD.test(url) ? url.slice("/uploads/".length) : null;
}

type LinkResult = { ok: true; url: string } | { ok: false; message: string };

/** Link colado no formulário: só https, sem usuário/senha, até 500 caracteres. */
export function parseImageLink(value: string): LinkResult {
  const text = value.trim();
  const fail = (message: string): LinkResult => ({ ok: false, message });

  if (!text) return fail("Informe o link da imagem.");
  if (text.length > MAX_IMAGE_URL_LENGTH) return fail("O link deve ter no máximo 500 caracteres.");
  if (!/^https:\/\//i.test(text) || !URL.canParse(text)) {
    return fail("Use um link completo começando com https://");
  }

  const url = new URL(text);
  if (url.username || url.password) return fail("O link não pode ter usuário ou senha.");
  // Um arquivo nosso reaproveitado por link seria apagado junto com o original.
  if (isBlobHost(url.hostname)) {
    return fail("Este link é do armazenamento do site. Use a opção Enviar.");
  }
  if (url.href.length > MAX_IMAGE_URL_LENGTH) {
    return fail("O link deve ter no máximo 500 caracteres.");
  }
  return { ok: true, url: url.href };
}

/** O que pode ir para o `src` de uma imagem vinda do banco. */
export function safeImageSrc(value: string | null): string | null {
  if (!value) return null;
  if (LOCAL_UPLOAD.test(value)) return value;
  return /^https:\/\//i.test(value) && URL.canParse(value) ? value : null;
}

export type ImageRequest =
  /** Gravar este valor (a imagem atual, um link ou nada). */
  | { kind: "url"; url: string | null }
  /** Enviar este arquivo e gravar a URL gerada. */
  | { kind: "file"; file: File }
  | { kind: "error"; message: string };

/**
 * Lê os campos `<nome>Mode`, `<nome>Url` e `<nome>File` de um ImageField. Sem o
 * campo de modo, a imagem atual é mantida.
 */
export function readImageRequest(
  formData: FormData,
  name: string,
  current: string | null,
): ImageRequest {
  const mode = formData.get(`${name}Mode`);

  if (mode === null) return { kind: "url", url: current };
  if (mode === "none") return { kind: "url", url: null };

  if (mode === "link") {
    const value = formData.get(`${name}Url`);
    const link = parseImageLink(typeof value === "string" ? value : "");
    return link.ok ? { kind: "url", url: link.url } : { kind: "error", message: link.message };
  }

  if (mode === "upload") {
    const file = formData.get(`${name}File`);
    if (file instanceof File && file.size > 0) return { kind: "file", file };
    if (current && isStoredImageUrl(current)) return { kind: "url", url: current };
    return { kind: "error", message: "Escolha um arquivo." };
  }

  return { kind: "error", message: "Opção de imagem inválida." };
}
