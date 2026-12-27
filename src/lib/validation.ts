import { z } from "zod";
import { HEX_COLOR } from "@/lib/colors";
import {
  DEFAULT_PRIVACY_TEXT,
  MAX_PRIVACY_TEXT_LENGTH,
  normalizePrivacyText,
} from "@/lib/privacy";
import {
  ABOUT_PLACEMENTS,
  MAX_ABOUT_BIO_LENGTH,
  MAX_ABOUT_BUTTON_LABEL_LENGTH,
  MAX_ABOUT_LINKS,
  MAX_ABOUT_NAME_LENGTH,
  MAX_ABOUT_TAGLINE_LENGTH,
  MAX_ABOUT_URL_LENGTH,
  MAX_ABOUT_WORKS,
  MAX_ABOUT_WORK_DESCRIPTION_LENGTH,
  MAX_ABOUT_WORK_TITLE_LENGTH,
  safeHttpsUrl,
} from "@/lib/about";
import { RESULTS_MODES, SCHEDULE_RESOLUTIONS } from "@/lib/results-schedule";
import { COUNTDOWN_MODES, parseBrasiliaLocal } from "@/lib/schedule";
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

/** Página de identidade visual: só o site (cor e banner da edição ficam em Edições). */
export const identitySchema = siteSettingsSchema;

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

/** Texto de uma linha: espaços repetidos e nas pontas somem. */
const collapse = (value: string) => value.replace(/\s+/g, " ").trim();

function oneLine(max: number, required?: string) {
  const base = z.string().transform(collapse);
  const limited = base.pipe(z.string().max(max, { error: `Use no máximo ${max} caracteres.` }));
  return required ? limited.pipe(z.string().min(1, { error: required })) : limited;
}

/** Endereço https opcional (vazio = ""); a exigência de preenchimento fica nas regras do objeto. */
const aboutUrl = (required?: string) =>
  z
    .string()
    .transform((value) => value.trim())
    .pipe(
      z
        .string()
        .max(MAX_ABOUT_URL_LENGTH, { error: `O endereço deve ter no máximo ${MAX_ABOUT_URL_LENGTH} caracteres.` })
        .refine((value) => value === "" || safeHttpsUrl(value) !== null, {
          error: "Use um endereço completo começando com https:// e sem espaços.",
        })
        .transform((value) => (value === "" ? "" : (safeHttpsUrl(value) as string))),
    )
    .refine((value) => !required || value !== "", { error: required });

/** Área "Sobre". As imagens (avatar e capas) são tratadas à parte, pelo upload. */
export const aboutSchema = z
  .object({
    enabled: z.boolean(),
    placement: z.enum(ABOUT_PLACEMENTS, { error: "Escolha onde mostrar na página inicial." }),
    displayName: oneLine(MAX_ABOUT_NAME_LENGTH),
    tagline: oneLine(MAX_ABOUT_TAGLINE_LENGTH),
    avatarShape: z.enum(["round", "square"], { error: "Escolha o formato da foto." }),
    bio: z
      .string()
      .transform(normalizePrivacyText)
      .pipe(
        z.string().max(MAX_ABOUT_BIO_LENGTH, {
          error: `Use no máximo ${MAX_ABOUT_BIO_LENGTH.toLocaleString("pt-BR")} caracteres.`,
        }),
      )
      .transform((value) => value || null),
    primaryButtonLabel: oneLine(MAX_ABOUT_BUTTON_LABEL_LENGTH),
    primaryButtonUrl: aboutUrl(),
    links: z
      .array(
        z.object({
          label: oneLine(MAX_ABOUT_BUTTON_LABEL_LENGTH, "Informe o texto do link."),
          url: aboutUrl("Informe o endereço do link."),
        }),
      )
      .max(MAX_ABOUT_LINKS, { error: `Use no máximo ${MAX_ABOUT_LINKS} links.` }),
    works: z
      .array(
        z.object({
          title: oneLine(MAX_ABOUT_WORK_TITLE_LENGTH, "Informe o título."),
          description: oneLine(MAX_ABOUT_WORK_DESCRIPTION_LENGTH),
          url: aboutUrl("Informe o endereço."),
          buttonLabel: oneLine(MAX_ABOUT_BUTTON_LABEL_LENGTH).transform((value) => value || null),
        }),
      )
      .max(MAX_ABOUT_WORKS, { error: `Use no máximo ${MAX_ABOUT_WORKS} trabalhos em destaque.` }),
  })
  .superRefine((value, ctx) => {
    if (value.enabled && !value.displayName) {
      ctx.addIssue({
        code: "custom",
        path: ["displayName"],
        message: "Informe o nome para habilitar a área Sobre.",
      });
    }
    // Botão principal: os dois campos ou nenhum.
    if (value.primaryButtonLabel && !value.primaryButtonUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["primaryButtonUrl"],
        message: "Informe o endereço do botão.",
      });
    }
    if (value.primaryButtonUrl && !value.primaryButtonLabel) {
      ctx.addIssue({
        code: "custom",
        path: ["primaryButtonLabel"],
        message: "Informe o texto do botão.",
      });
    }
  });

/** Nova ordem das categorias: todos os ids, sem repetir. */
export const categoryOrderSchema = z
  .array(idSchema)
  .min(1)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length, { error: "Há categorias repetidas." });

/** Categorias já reveladas na cerimônia (pode vir vazia). */
export const revealedIdsSchema = z.array(idSchema).max(500);

export const editionSchema = z.object({
  id: optionalId,
  name: requiredName,
  year: z.coerce
    .number({ error: "Informe o ano." })
    .int({ error: "Informe um ano válido." })
    .min(2000, { error: "Informe um ano a partir de 2000." })
    .max(2100, { error: "Informe um ano até 2100." }),
  accentColor: optionalColor,
  bannerColor: optionalColor,
});

/** Data/hora de Brasília (datetime-local) opcional; vazio vira `null`. */
const optionalBrasiliaDate = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const date = parseBrasiliaLocal(value);
    if (!date) ctx.addIssue({ code: "custom", message: "Informe uma data e hora válidas." });
    return date;
  });

const futureMessage = "Informe uma data e hora no futuro.";

export const countdownModeSchema = z.enum(COUNTDOWN_MODES, {
  error: "Escolha como mostrar a contagem.",
});

/** Data da publicação dos resultados (datetime-local, Brasília); vazio vira `null`. */
const optionalResultsDate = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const date = parseBrasiliaLocal(value);
    if (!date) {
      ctx.addIssue({
        code: "custom",
        message: "Informe uma data e hora válidas para a publicação dos resultados.",
      });
    }
    return date;
  });

const resultsModeSchema = z.enum(RESULTS_MODES, {
  error: "Escolha como publicar os resultados.",
});

/**
 * Formulário do agendamento (só o formato dos campos): as regras entre as datas
 * ficam em planSchedule (src/lib/results-schedule.ts). `resultsMode` vazio = "publish".
 */
export const scheduleFormSchema = z.object({
  id: idSchema,
  intent: z.enum(["schedule-open", "schedule-close", "remove"], {
    error: "Escolha o que agendar.",
  }),
  opensAt: optionalBrasiliaDate,
  closesAt: optionalBrasiliaDate,
  countdownMode: countdownModeSchema,
  resultsMode: z.preprocess((value) => (value === "" ? "publish" : value), resultsModeSchema),
  resultsAt: optionalResultsDate,
  resolution: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z
      .enum(SCHEDULE_RESOLUTIONS, {
        error: "Escolha uma das opções para resolver a data da publicação dos resultados.",
      })
      .optional(),
  ),
});

/**
 * Escolha da publicação dos resultados (ao encerrar ou depois). `at` é exigido em
 * "schedule"; o "no futuro" é conferido pela ação com o relógio do banco.
 */
export const resultsChoiceSchema = z
  .object({
    mode: resultsModeSchema,
    at: optionalResultsDate.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.mode === "schedule" && !value.at) {
      ctx.addIssue({
        code: "custom",
        path: ["at"],
        message: "Informe a data e hora da publicação dos resultados.",
      });
    }
  });

/** Escolha ao reabrir uma votação cujo prazo já passou. */
export const reopenSchema = z
  .object({
    reopen: z.enum(["new-deadline", "no-deadline"]).optional(),
    closesAt: optionalBrasiliaDate.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.reopen !== "new-deadline") return;
    if (!value.closesAt) {
      ctx.addIssue({ code: "custom", path: ["closesAt"], message: "Informe o novo prazo." });
    } else if (value.closesAt.getTime() <= Date.now()) {
      ctx.addIssue({ code: "custom", path: ["closesAt"], message: futureMessage });
    }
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
  /** Links das lojas (linhas vazias já descartadas pela action). */
  links: z
    .array(z.string().trim().max(500, { error: "Link muito longo." }))
    .max(8, { error: "Use no máximo 8 links." }),
  /** Posição (no formulário) do link principal; valor inválido vira 0. */
  primaryLink: z.coerce.number().int().min(0).catch(0),
  /** De onde vem a capa; ausente = envio de arquivo, capa atual ou capa da Steam. */
  coverSource: z.enum(["store", "upload", "keep"]).optional(),
  /** Capa sugerida pela loja (só vale com coverSource "store"). */
  coverUrl: z.string().trim().max(500, { error: "Link da capa muito longo." }),
  coverStyle: z.enum(["wide", "icon"]).catch("wide"),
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
