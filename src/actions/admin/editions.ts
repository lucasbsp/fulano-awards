"use server";

import { and, eq, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { getDb } from "@/db";
import { categories, editions } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { isUniqueViolation } from "@/lib/db-errors";
import { effectiveStatusSql, serverNowSql } from "@/lib/edition-status";
import { deleteStoredImage, resolveImage } from "@/lib/storage";
import type { ActionResult, FormState } from "@/lib/types";
import {
  buildScheduleSchema,
  editionSchema,
  fieldErrorsFrom,
  idSchema,
  reopenSchema,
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
    .set({ isActive: true, votingStatus: "draft", opensAt: null, closesAt: null })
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

/** Lê o estado da edição com o relógio do banco (para decidir transições e prazos). */
async function readScheduleState(id: number) {
  const db = await getDb();
  const [row] = await db
    .select({
      stored: editions.votingStatus,
      effective: effectiveStatusSql,
      opensAt: editions.opensAt,
      closesAt: editions.closesAt,
      now: serverNowSql,
    })
    .from(editions)
    .where(eq(editions.id, id));
  return row ? { ...row, now: new Date(row.now) } : null;
}

/**
 * Muda o status à mão. Fechar limpa o prazo (closes_at); voltar a rascunho
 * limpa o agendamento todo. Reabrir com o prazo já vencido exige a escolha
 * `reopen`: "new-deadline" (com `closesAt`, horário de Brasília) ou "no-deadline".
 */
export async function setVotingStatus(
  id: number,
  status: string,
  options?: { reopen?: string; closesAt?: string },
): Promise<ActionResult<null>> {
  await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsedStatus = votingStatusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) {
    return { ok: false, error: "invalid", message: "Dados inválidos." };
  }

  const state = await readScheduleState(parsedId.data);
  if (!state) return notFoundResult;

  // Uma votação que ainda não abriu não tem o que encerrar.
  if (parsedStatus.data === "closed" && state.effective === "draft") {
    return {
      ok: false,
      error: "invalid",
      message: "Só dá para encerrar uma votação que já abriu.",
    };
  }

  // Fechar não mexe em opens_at; abrir e rascunho o limpam (já não valem).
  let changes: Partial<typeof editions.$inferInsert> = { votingStatus: parsedStatus.data };
  if (parsedStatus.data === "closed") {
    changes = { ...changes, closesAt: null };
  } else if (parsedStatus.data === "draft") {
    changes = { ...changes, opensAt: null, closesAt: null };
  } else {
    const expired = state.closesAt !== null && state.closesAt <= state.now;
    changes = { ...changes, opensAt: null };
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
 * Salva o agendamento (campos `id`, `opensAt`, `closesAt`, `countdownMode`;
 * datas em horário de Brasília, "AAAA-MM-DDTHH:mm", vazio = sem data). A abertura
 * só vale em rascunho; transições já vencidas são gravadas antes, para o
 * agendamento antigo não reverter o status.
 */
export async function saveEditionSchedule(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin("/admin");
  const parsed = buildScheduleSchema().safeParse({
    id: textField(formData, "id"),
    opensAt: textField(formData, "opensAt"),
    closesAt: textField(formData, "closesAt"),
    countdownMode: textField(formData, "countdownMode"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { id, countdownMode } = parsed.data;
  let { opensAt, closesAt } = parsed.data;

  const state = await readScheduleState(id);
  if (!state) return { message: "Edição não encontrada." };

  // Grava o que já aconteceu pelo relógio (ex.: abriu sozinha) antes de mudar as datas.
  const status = state.effective;
  if (status === "closed" && closesAt) {
    return { fieldErrors: { closesAt: "Reabra a votação para definir um novo prazo." } };
  }
  if (status === "draft") {
    if (opensAt && opensAt <= state.now) {
      return { fieldErrors: { opensAt: "Informe uma data e hora no futuro." } };
    }
  } else {
    opensAt = null;
  }
  if (status === "closed") closesAt = null;

  const db = await getDb();
  await db
    .update(editions)
    .set({ votingStatus: status, opensAt, closesAt, countdownMode })
    .where(eq(editions.id, id));

  refresh();
  return { ok: true, message: "Agendamento salvo." };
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
