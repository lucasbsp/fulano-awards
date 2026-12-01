import { z } from "zod";
import { HEX_COLOR } from "@/lib/colors";
import {
  DEFAULT_PRIVACY_TEXT,
  MAX_PRIVACY_TEXT_LENGTH,
  normalizePrivacyText,
} from "@/lib/privacy";
import { MAX_SITE_NAME_LENGTH } from "@/lib/site";

z.config(z.locales.pt());

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/**
 * Aceita apenas caminhos internos: começa com `/`, não com `//`. Barras
 * invertidas e caracteres de controle também são recusados, porque o navegador
 * os normaliza e pode transformar o caminho em um endereço externo.
 */
export function safeCallbackUrl(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  const hasUnsafeChar = [...value].some((char) => char === "\\" || char < " ");
  return hasUnsafeChar ? "/" : value;
}

export const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

export const voteSchema = z.object({ categoryId: idSchema, gameId: idSchema });

export const votingStatusSchema = z.enum(["draft", "open", "closed"]);

const optionalId = z.preprocess((value) => value || undefined, idSchema.optional());

const requiredName = z
  .string()
  .trim()
  .min(1, { error: "Informe o nome." })
  .max(120, { error: "Use no máximo 120 caracteres." });

const optionalDescription = z
  .string()
  .trim()
  .max(500, { error: "Use no máximo 500 caracteres." })
  .transform((value) => value || null);

/** Cor opcional em `#rrggbb`; vazio vira `null` (cor padrão). */
export const optionalColor = z
  .string()
  .trim()
  .refine((value) => value === "" || HEX_COLOR.test(value), {
    error: "Use uma cor no formato #rrggbb.",
  })
  .transform((value) => value.toLowerCase() || null);

export const siteSettingsSchema = z.object({
  siteName: z
    .string()
    .trim()
    .max(MAX_SITE_NAME_LENGTH, { error: `Use no máximo ${MAX_SITE_NAME_LENGTH} caracteres.` })
    .transform((value) => value || null),
  primaryColor: optionalColor,
});

/** Página de identidade visual: site e, se houver, a edição ativa. */
export const identitySchema = siteSettingsSchema.extend({
  editionId: optionalId,
  accentColor: optionalColor,
});

/** Página de privacidade: e-mail vazio e texto vazio ou padrão viram `null`. */
export const privacySchema = z.object({
  contactEmail: z
    .string()
    .trim()
    .refine((value) => value === "" || emailSchema.safeParse(value).success, {
      error: "Informe um e-mail válido.",
    })
    .transform((value) => value.toLowerCase() || null),
  body: z
    .string()
    .transform(normalizePrivacyText)
    .pipe(
      z.string().max(MAX_PRIVACY_TEXT_LENGTH, {
        error: "Use no máximo 10.000 caracteres.",
      }),
    )
    .transform((value) => (value === "" || value === DEFAULT_PRIVACY_TEXT ? null : value)),
});

/** Nova ordem das categorias: todos os ids, sem repetir. */
export const categoryOrderSchema = z
  .array(idSchema)
  .min(1)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length, { error: "Há categorias repetidas." });

export const editionSchema = z.object({
  id: optionalId,
  name: requiredName,
  year: z.coerce
    .number({ error: "Informe o ano." })
    .int({ error: "Informe um ano válido." })
    .min(2000, { error: "Informe um ano a partir de 2000." })
    .max(2100, { error: "Informe um ano até 2100." }),
  accentColor: optionalColor,
});

export const categorySchema = z.object({
  id: optionalId,
  name: requiredName,
  slug: z.string().trim().max(120),
  description: optionalDescription,
  color: optionalColor,
});

export const gameSchema = z.object({
  id: optionalId,
  name: requiredName,
  description: optionalDescription,
  steamUrl: z.string().trim().max(500, { error: "Link muito longo." }),
  /** Opcional: um jogo pode ficar sem categoria. */
  categoryIds: z.array(idSchema),
});

export const gameCategoriesSchema = z.object({
  gameId: idSchema,
  categoryIds: gameSchema.shape.categoryIds,
});

/** Primeira mensagem de erro de cada campo, para exibir no formulário. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    result[String(issue.path[0] ?? "form")] ??= issue.message;
  }
  return result;
}

/** Lê um campo de texto do FormData (ausente ou arquivo viram ""). */
export function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}
