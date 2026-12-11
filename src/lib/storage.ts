import "server-only";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, put } from "@vercel/blob";
import { MAX_COVER_BYTES } from "@/lib/cover";
import {
  isStoredImageUrl,
  localUploadPath,
  readImageRequest,
  type ImageFolder,
} from "@/lib/image-input";

/** Erro com mensagem que pode ser mostrada no formulário. */
export class ImageError extends Error {}

/** Confere o conteúdo: o tipo informado pelo navegador não é confiável. */
function detectImage(
  bytes: Buffer,
  folder: ImageFolder,
): { ext: string; type: string } | null {
  const ascii = (start: number, end: number) => bytes.toString("latin1", start, end);

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", type: "image/jpeg" };
  }
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return { ext: "png", type: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (ascii(4, 8) === "ftyp" && /avif|avis/.test(ascii(8, 32))) {
    return { ext: "avif", type: "image/avif" };
  }
  // ICO (e não CUR, que tem 02 no tipo): só no ícone do site, com ao menos 1 imagem
  // e espaço para o cabeçalho (6) mais uma entrada (16).
  if (
    folder === "favicons" &&
    bytes.length >= 22 &&
    bytes[0] === 0 &&
    bytes[1] === 0 &&
    bytes[2] === 1 &&
    bytes[3] === 0 &&
    bytes.readUInt16LE(4) > 0
  ) {
    return { ext: "ico", type: "image/x-icon" };
  }
  return null;
}

function localPath(relative: string): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), "public", "uploads", relative);
}

/**
 * O Blob conectado na Vercel informa `BLOB_STORE_ID` (autentica por OIDC); a
 * conexão por token informa `BLOB_READ_WRITE_TOKEN`. O SDK aceita os dois.
 */
function hasBlob(): boolean {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

/**
 * Grava a imagem e devolve a URL pública: Vercel Blob quando conectado; sem ele,
 * `public/uploads` (só em desenvolvimento).
 */
export async function saveImage(file: File, folder: ImageFolder): Promise<string> {
  if (file.size > MAX_COVER_BYTES) throw new ImageError("A imagem deve ter no máximo 4 MB.");

  const bytes = Buffer.from(await file.arrayBuffer());
  const image = detectImage(bytes, folder);
  if (!image) {
    throw new ImageError(
      folder === "favicons"
        ? "Envie uma imagem PNG, JPEG, WebP, AVIF ou ICO."
        : "Envie uma imagem JPEG, PNG, WebP ou AVIF.",
    );
  }

  const fileName = `${folder}/${crypto.randomUUID()}.${image.ext}`;

  if (hasBlob()) {
    const blob = await put(fileName, bytes, { access: "public", contentType: image.type });
    return blob.url;
  }

  if (process.env.NODE_ENV !== "development") {
    throw new ImageError("Upload indisponível: conecte um Blob ao projeto na Vercel.");
  }

  await mkdir(localPath(folder), { recursive: true });
  await writeFile(localPath(fileName), bytes);
  return `/uploads/${fileName}`;
}

/**
 * Apaga uma imagem enviada por nós (URLs da Steam e links são ignorados). Falhas
 * só são registradas: um arquivo órfão não deve impedir a operação principal.
 */
export async function deleteStoredImage(url: string | null | undefined): Promise<void> {
  if (!url || !isStoredImageUrl(url)) return;
  try {
    const local = localUploadPath(url);
    if (local) await unlink(localPath(local));
    else if (hasBlob()) await del(url);
  } catch (error) {
    console.warn("Não foi possível apagar a imagem:", url, error);
  }
}

export type ResolvedImage =
  /** `uploaded`: arquivo criado agora, a apagar se o banco falhar. */
  | { ok: true; url: string | null; uploaded: string | null }
  | { ok: false; message: string };

/** Valida o ImageField `name` e envia o arquivo, se houver. */
export async function resolveImage(
  formData: FormData,
  name: string,
  current: string | null,
  folder: ImageFolder,
): Promise<ResolvedImage> {
  const request = readImageRequest(formData, name, current);
  if (request.kind === "error") return { ok: false, message: request.message };
  if (request.kind === "url") return { ok: true, url: request.url, uploaded: null };

  try {
    const url = await saveImage(request.file, folder);
    return { ok: true, url, uploaded: url };
  } catch (error) {
    if (!(error instanceof ImageError)) throw error;
    return { ok: false, message: error.message };
  }
}
