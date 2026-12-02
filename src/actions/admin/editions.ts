"use server";

import { and, eq, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { getDb } from "@/db";
import { categories, editions } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { isUniqueViolation } from "@/lib/db-errors";
import { deleteStoredImage, resolveImage } from "@/lib/storage";
import type { ActionResult, FormState } from "@/lib/types";
import {
  editionSchema,
  fieldErrorsFrom,
  idSchema,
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

/** Por segurança, a edição reativada volta a Rascunho: a votação só abre de propósito. */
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
    .set({ isActive: true, votingStatus: "draft" })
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

export async function setVotingStatus(id: number, status: string): Promise<ActionResult<null>> {
  await requireAdmin();
  const parsedId = idSchema.safeParse(id);
  const parsedStatus = votingStatusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) {
    return { ok: false, error: "invalid", message: "Dados inválidos." };
  }

  const db = await getDb();
  const updated = await db
    .update(editions)
    .set({ votingStatus: parsedStatus.data })
    .where(eq(editions.id, parsedId.data))
    .returning({ id: editions.id });
  if (updated.length === 0) return notFoundResult;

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
