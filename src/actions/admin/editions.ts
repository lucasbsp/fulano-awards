"use server";

import { and, eq, ne } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import { refresh } from "next/cache";
import { getDb } from "@/db";
import { categories, editions } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { isUniqueViolation } from "@/lib/db-errors";
import { effectiveStatusSql, serverNowSql } from "@/lib/edition-status";
import { interruptedReveal } from "@/lib/live-reveal-sql";
import { planSchedule } from "@/lib/results-schedule";
import { formatBrasilia } from "@/lib/schedule";
import { deleteStoredImage, resolveImage } from "@/lib/storage";
import type { ActionResult, FormState } from "@/lib/types";
import {
  editionSchema,
  fieldErrorsFrom,
  idSchema,
  reopenSchema,
  countdownModeSchema,
  resultsChoiceSchema,
  scheduleFormSchema,
  textField,
  votingStatusSchema,
} from "@/lib/validation";

const notFoundResult: ActionResult<null> = {
  ok: false,
  error: "invalid",
  message: "Edição não encontrada.",
};

function parseEdition(formData: FormData) {
  return editionSchema.safeParse({
    id: textField(formData, "id"),
    name: textField(formData, "name"),
    year: textField(formData, "year") || undefined,
    accentColor: textField(formData, "accentColor"),
    bannerColor: textField(formData, "bannerColor"),
  });
}

/** Nova edição começa como rascunho; só fica ativa se não houver outra ativa. */
export async function createEdition(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin");
  const parsed = parseEdition(formData);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { name, year, accentColor, bannerColor } = parsed.data;

  const db = await getDb();
  const banner = await resolveImage(formData, "banner", null, "banners");
  if (!banner.ok) return { fieldErrors: { banner: banner.message } };
  // A cor do banner só vale sem imagem.
  const values = {
    name,
    year,
    accentColor,
    bannerColor: banner.url ? null : bannerColor,
    bannerUrl: banner.url,
  };

  const [active] = await db
    .select({ id: editions.id })
    .from(editions)
    .where(eq(editions.isActive, true))
    .limit(1);

  try {
    try {
      await db.insert(editions).values({ ...values, isActive: !active });
    } catch (error) {
      // Outra edição foi ativada entre a consulta e a inserção.
      if (!isUniqueViolation(error)) throw error;
      await db.insert(editions).values(values);
    }
  } catch (error) {
    await deleteStoredImage(banner.uploaded);
    throw error;
  }

  refresh();
  return { ok: true, message: "Edição criada." };
}

export async function updateEdition(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin");
  const parsed = parseEdition(formData);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { id, name, year, accentColor, bannerColor } = parsed.data;
  if (!id) return { message: "Edição não encontrada." };

  const db = await getDb();
  const [current] = await db
    .select({ bannerUrl: editions.bannerUrl, bannerColor: editions.bannerColor })
    .from(editions)
    .where(eq(editions.id, id));
  if (!current) return { message: "Edição não encontrada." };

  const banner = await resolveImage(formData, "banner", current.bannerUrl, "banners");
  if (!banner.ok) return { fieldErrors: { banner: banner.message } };

  try {
    const updated = await db
      .update(editions)
      .set({
        name,
        year,
        accentColor,
        // Com imagem, a cor salva fica como está; sem imagem, vale a enviada.
        bannerColor: banner.url ? current.bannerColor : bannerColor,
        bannerUrl: banner.url,
      })
      .where(eq(editions.id, id))
      .returning({ id: editions.id });
    if (updated.length === 0) {
      await deleteStoredImage(banner.uploaded);
      return { message: "Edição não encontrada." };
    }
  } catch (error) {
    await deleteStoredImage(banner.uploaded);
    throw error;
  }
  if (current.bannerUrl !== banner.url) await deleteStoredImage(current.bannerUrl);

  refresh();
  return { ok: true, message: "Edição salva." };
}

/** Por segurança, a edição reativada volta a Rascunho, sem agendamento: a votação só abre de propósito. */
export async function activateEdition(id: number): Promise<ActionResult<null>> {
  await requireAdmin("/admin");
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return notFoundResult;

  const db = await getDb();
  // Confere antes: um id inexistente desativaria todas as edições.
  const [edition] = await db
    .select({ id: editions.id, isActive: editions.isActive })
    .from(editions)
    .where(eq(editions.id, parsed.data));
  if (!edition) return notFoundResult;
  // Já ativa (clique repetido ou tela antiga): não mexe no status.
  if (edition.isActive) return { ok: true, data: null };

  // Sem transação: primeiro desativa as outras (o índice único permite uma ativa).
  await db
    .update(editions)
    .set({ isActive: false })
    .where(and(eq(editions.isActive, true), ne(editions.id, edition.id)));
  await db
    .update(editions)
    .set({
      isActive: true,
      votingStatus: "draft", opensAt: null,
      closesAt: null,
      hideResults: false,
      resultsAt: null,
      liveRevealIds: interruptedReveal,
    })
    .where(eq(editions.id, edition.id));

  refresh();
  return { ok: true, data: null };
}

/**
 * Tira a edição do ar sem ativar outra. Categorias e votos ficam guardados; ao
 * reativar, a votação volta como rascunho.
 */
export async function deactivateEdition(id: number): Promise<ActionResult<null>> {
  await requireAdmin("/admin");
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return notFoundResult;

  const db = await getDb();
  const updated = await db
    .update(editions)
    .set({ isActive: false })
    .where(eq(editions.id, parsed.data))
    .returning({ id: editions.id });
  if (updated.length === 0) return notFoundResult;

  refresh();
  return { ok: true, data: null };
}

/** Só a edição ativa tem votação: ativar outra a devolve a rascunho. */
const inactiveResult = {
  ok: false,
  error: "invalid",
  message: "Ative a edição para mexer na votação dela.",
} as const;

/** Lê o estado da edição com o relógio do banco (para decidir transições e prazos). */
async function readScheduleState(id: number) {
  const db = await getDb();
  const [row] = await db
    .select({
      stored: editions.votingStatus,
      isActive: editions.isActive,
      effective: effectiveStatusSql,
      opensAt: editions.opensAt,
      closesAt: editions.closesAt,
      resultsAt: editions.resultsAt,
      now: serverNowSql,
    })
    .from(editions)
    .where(eq(editions.id, id));
  return row ? { ...row, now: new Date(row.now) } : null;
}

/**
 * Muda o status à mão. Fechar limpa o prazo (closes_at) e aplica a escolha de
 * publicação `results` ({ mode, at? }, `at` em horário de Brasília; padrão
 * "publish" = públicos na hora; `countdownMode` só é gravado em "schedule"). Reabrir (vindo de "closed") volta ao padrão
 * "publicar ao encerrar" (limpa results_at e hide_results); abrir um rascunho
 * mantém o que foi configurado no agendamento; voltar a rascunho limpa tudo.
 * Reabrir com o prazo já vencido exige a escolha `reopen`: "new-deadline"
 * (com `closesAt`, horário de Brasília) ou "no-deadline".
 */
export async function setVotingStatus(
  id: number,
  status: string,
  options?: {
    reopen?: string;
    closesAt?: string;
    results?: { mode: string; at?: string };
    countdownMode?: string;
  },
): Promise<ActionResult<null>> {
  await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsedStatus = votingStatusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) {
    return { ok: false, error: "invalid", message: "Dados inválidos." };
  }

  const state = await readScheduleState(parsedId.data);
  if (!state) return notFoundResult;
  if (!state.isActive) return inactiveResult;

  // Uma votação que ainda não abriu não tem o que encerrar.
  if (parsedStatus.data === "closed" && state.effective === "draft") {
    return {
      ok: false,
      error: "invalid",
      message: "Só dá para encerrar uma votação que já abriu.",
    };
  }

  // Fechar não mexe em opens_at; abrir e rascunho o limpam (já não valem).
  // Qualquer mudança de status à mão encerra a revelação ao vivo.
  let changes: PgUpdateSetSource<typeof editions> = {
    votingStatus: parsedStatus.data,
    liveRevealIds: interruptedReveal,
  };
  if (parsedStatus.data === "closed") {
    const choice = resultsChoiceSchema.safeParse(options?.results ?? { mode: "publish" });
    if (!choice.success) {
      return { ok: false, error: "invalid", message: choice.error.issues[0].message };
    }
    const resultsAt = choice.data.mode === "schedule" ? (choice.data.at ?? null) : null;
    if (resultsAt && resultsAt <= state.now) {
      return { ok: false, error: "invalid", message: "Informe uma data e hora no futuro." };
    }
    const countdown = countdownModeSchema.optional().safeParse(options?.countdownMode);
    if (!countdown.success) {
      return { ok: false, error: "invalid", message: countdown.error.issues[0].message };
    }
    changes = {
      ...changes,
      closesAt: null,
      hideResults: choice.data.mode !== "publish",
      resultsAt,
      // `undefined` é ignorado pelo Drizzle.
      countdownMode: choice.data.mode === "schedule" ? countdown.data : undefined,
    };
  } else if (parsedStatus.data === "draft") {
    changes = { ...changes, opensAt: null, closesAt: null, hideResults: false, resultsAt: null };
  } else {
    const expired = state.closesAt !== null && state.closesAt <= state.now;
    changes = { ...changes, opensAt: null };
    if (state.effective === "closed") {
      changes = { ...changes, hideResults: false, resultsAt: null };
    }
    if (expired) {
      const choice = reopenSchema.safeParse(options ?? {});
      if (!choice.success) {
        return { ok: false, error: "invalid", message: choice.error.issues[0].message };
      }
      if (!choice.data.reopen) {
        return {
          ok: false,
          error: "deadline_choice_required",
          message: "O prazo desta votação já passou. Defina um novo prazo ou reabra sem prazo.",
        };
      }
      changes = {
        ...changes,
        closesAt: choice.data.reopen === "new-deadline" ? (choice.data.closesAt ?? null) : null,
      };
      // Novo prazo depois da publicação marcada: os resultados seguem ocultos, sem data.
      if (changes.closesAt && state.resultsAt && changes.closesAt > state.resultsAt) {
        changes = { ...changes, resultsAt: null };
      }
    }
  }

  const db = await getDb();
  const updated = await db
    .update(editions)
    .set(changes)
    .where(eq(editions.id, parsedId.data))
    .returning({ id: editions.id });
  if (updated.length === 0) return notFoundResult;

  refresh();
  return { ok: true, data: null };
}

/**
 * Agendamento da abertura ou do encerramento. `intent`: "schedule-open" (rascunho,
 * exige `opensAt`), "schedule-close" (aberta, exige `closesAt`, salvo com a
 * publicação dos resultados agendada: aí vale o conflito "closing-missing") ou
 * "remove". Demais campos: `id`, `countdownMode`, `resultsMode`
 * publish|schedule|hidden (vazio = publish), `resultsAt` e, para resolver um
 * conflito, `resolution`; datas em horário de Brasília, "AAAA-MM-DDTHH:mm",
 * vazio = sem data. As regras entre as datas estão em planSchedule. Em conflito
 * (publicação dos resultados sem encerramento, ou antes dele) devolve
 * `{ conflict }` e NÃO grava nada. Transições já vencidas são gravadas junto, para
 * o agendamento antigo não reverter o status.
 *
 * "remove" ignora as datas enviadas: apaga a abertura e o encerramento (sem
 * abertura, o prazo de um rascunho ficaria invisível). Uma publicação com data
 * não vale sem encerramento: os resultados seguem ocultos, sem data.
 */
export async function saveEditionSchedule(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin("/admin");
  const parsed = scheduleFormSchema.safeParse({
    id: textField(formData, "id"),
    intent: textField(formData, "intent"),
    opensAt: textField(formData, "opensAt"),
    closesAt: textField(formData, "closesAt"),
    countdownMode: textField(formData, "countdownMode"),
    resultsMode: textField(formData, "resultsMode"),
    resultsAt: textField(formData, "resultsAt"),
    resolution: textField(formData, "resolution"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { id, intent, countdownMode, resultsMode, resolution } = parsed.data;

  const state = await readScheduleState(id);
  if (!state) return { message: "Edição não encontrada." };
  if (!state.isActive) return { message: inactiveResult.message };

  // Grava o que já aconteceu pelo relógio (ex.: abriu sozinha) antes de mudar as datas.
  const status = state.effective;
  // A tela pode estar velha: o status precisa ser o que o diálogo mostrava.
  if (status === "closed") return { message: "A votação já foi encerrada." };
  if (intent === "schedule-open" && status !== "draft") {
    return { message: "A votação já abriu." };
  }
  if (intent === "schedule-close" && status !== "open") {
    return { message: "A votação não está aberta." };
  }

  const db = await getDb();
  if (intent === "remove") {
    await db
      .update(editions)
      .set({ votingStatus: status, opensAt: null, closesAt: null, resultsAt: null })
      .where(eq(editions.id, id));
    refresh();
    return { ok: true, message: "Agendamento removido." };
  }

  if (intent === "schedule-open" && !parsed.data.opensAt) {
    return { fieldErrors: { opensAt: "Informe a data e hora da abertura." } };
  }
  if (intent === "schedule-close" && !parsed.data.closesAt && resultsMode !== "schedule") {
    return { fieldErrors: { closesAt: "Informe a data e hora do encerramento." } };
  }

  const plan = planSchedule({
    status,
    opensAt: parsed.data.opensAt,
    closesAt: parsed.data.closesAt,
    resultsMode,
    resultsAt: parsed.data.resultsAt,
    now: state.now,
    resolution,
  });
  if ("fieldErrors" in plan) return { fieldErrors: plan.fieldErrors };
  if ("conflict" in plan) {
    return {
      conflict: {
        kind: plan.conflict,
        closesAt: plan.closesAt ? formatBrasilia(plan.closesAt) : null,
        resultsAt: formatBrasilia(plan.resultsAt),
      },
    };
  }

  await db
    .update(editions)
    .set({
      votingStatus: status,
      opensAt: plan.opensAt,
      closesAt: plan.closesAt,
      hideResults: plan.hideResults,
      resultsAt: plan.resultsAt,
      countdownMode,
    })
    .where(eq(editions.id, id));

  refresh();
  return { ok: true, message: "Agendamento salvo." };
}

/**
 * Publicação dos resultados depois do encerramento (só com status efetivo
 * "closed"): "publish" = públicos agora; "schedule" = públicos em `at` (horário de
 * Brasília, no futuro); "hidden" = ocultos até o admin publicar. `countdownMode`
 * (onde a contagem aparece) só é gravado em "schedule"; ausente = não muda.
 */
export async function saveResultsPublication(
  id: number,
  mode: string,
  at?: string,
  countdownMode?: string,
): Promise<ActionResult<null>> {
  await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const choice = resultsChoiceSchema.safeParse({ mode, at });
  const countdown = countdownModeSchema.optional().safeParse(countdownMode);
  if (!parsedId.success) return { ok: false, error: "invalid", message: "Dados inválidos." };
  if (!choice.success) {
    return { ok: false, error: "invalid", message: choice.error.issues[0].message };
  }
  if (!countdown.success) {
    return { ok: false, error: "invalid", message: countdown.error.issues[0].message };
  }

  const state = await readScheduleState(parsedId.data);
  if (!state) return notFoundResult;
  if (!state.isActive) return inactiveResult;
  if (state.effective !== "closed") {
    return {
      ok: false,
      error: "invalid",
      message: "Os resultados só podem ser publicados depois do encerramento.",
    };
  }

  const resultsAt = choice.data.mode === "schedule" ? (choice.data.at ?? null) : null;
  if (resultsAt && resultsAt <= state.now) {
    return { ok: false, error: "invalid", message: "Informe uma data e hora no futuro." };
  }

  const db = await getDb();
  // Grava o status que já vale pelo relógio: o prazo vencido e a data de publicação seguem coerentes.
  await db
    .update(editions)
    .set({
      votingStatus: "closed",
      hideResults: choice.data.mode !== "publish",
      resultsAt,
      // Publicar, ocultar ou agendar pelo painel encerra a revelação ao vivo.
      liveRevealIds: interruptedReveal,
      // `undefined` é ignorado pelo Drizzle.
      countdownMode: choice.data.mode === "schedule" ? countdown.data : undefined,
    })
    .where(eq(editions.id, parsedId.data));

  refresh();
  return { ok: true, data: null };
}

export async function deleteEdition(id: number): Promise<ActionResult<null>> {
  await requireAdmin("/admin");
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return notFoundResult;

  const db = await getDb();
  // Antes de excluir: as categorias saem junto (cascade) e levam as URLs.
  const categoryImages = await db
    .select({ imageUrl: categories.imageUrl, bannerUrl: categories.bannerUrl })
    .from(categories)
    .where(eq(categories.editionId, parsed.data));
  const [deleted] = await db
    .delete(editions)
    .where(and(eq(editions.id, parsed.data), eq(editions.isActive, false)))
    .returning({ bannerUrl: editions.bannerUrl });
  if (!deleted) {
    return { ok: false, error: "conflict", message: "A edição ativa não pode ser excluída." };
  }
  const files = categoryImages.flatMap((row) => [row.imageUrl, row.bannerUrl]);
  await Promise.all([deleted.bannerUrl, ...files].map(deleteStoredImage));

  refresh();
  return { ok: true, data: null };
}
