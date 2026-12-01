"use server";

import { and, eq, max } from "drizzle-orm";
import { refresh } from "next/cache";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { isUniqueViolation } from "@/lib/db-errors";
import { getActiveEdition } from "@/lib/queries";
import { slugify } from "@/lib/slug";
import { deleteStoredImage, resolveImage } from "@/lib/storage";
import type { ActionResult, FormState } from "@/lib/types";
import {
  categoryOrderSchema,
  categorySchema,
  fieldErrorsFrom,
  idSchema,
  textField,
} from "@/lib/validation";

const notFoundResult: ActionResult<null> = {
  ok: false,
  error: "invalid",
  message: "Categoria não encontrada.",
};

export async function saveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/categorias");
  const parsed = categorySchema.safeParse({
    id: textField(formData, "id"),
    name: textField(formData, "name"),
    slug: textField(formData, "slug"),
    description: textField(formData, "description"),
    color: textField(formData, "color"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { id, name, description, color } = parsed.data;

  const slug = slugify(parsed.data.slug || name);
  if (!slug) return { fieldErrors: { slug: "Use ao menos uma letra ou número." } };

  const edition = await getActiveEdition();
  if (!edition) return { message: "Não há edição ativa." };

  const db = await getDb();
  let currentImage: string | null = null;
  let currentBanner: string | null = null;
  if (id) {
    const [current] = await db
      .select({ imageUrl: categories.imageUrl, bannerUrl: categories.bannerUrl })
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.editionId, edition.id)));
    if (!current) return { message: "Categoria não encontrada." };
    currentImage = current.imageUrl;
    currentBanner = current.bannerUrl;
  }

  const image = await resolveImage(formData, "image", currentImage, "categories");
  if (!image.ok) return { fieldErrors: { image: image.message } };
  const banner = await resolveImage(formData, "banner", currentBanner, "banners");
  if (!banner.ok) {
    await deleteStoredImage(image.uploaded);
    return { fieldErrors: { banner: banner.message } };
  }
  const visual = {
    color,
    imageUrl: image.url,
    bannerUrl: banner.url,
    // Caixa de seleção: só vem marcada; sem banner não há o que repetir.
    bannerRepeat: banner.url !== null && formData.get("bannerRepeat") === "on",
  };
  const discardUploads = () =>
    Promise.all([image.uploaded, banner.uploaded].map(deleteStoredImage));

  try {
    if (id) {
      const updated = await db
        .update(categories)
        .set({ name, slug, description, ...visual })
        .where(and(eq(categories.id, id), eq(categories.editionId, edition.id)))
        .returning({ id: categories.id });
      if (updated.length === 0) {
        await discardUploads();
        return { message: "Categoria não encontrada." };
      }
    } else {
      const [last] = await db
        .select({ value: max(categories.sortOrder) })
        .from(categories)
        .where(eq(categories.editionId, edition.id));
      await db.insert(categories).values({
        editionId: edition.id,
        name,
        slug,
        description,
        ...visual,
        sortOrder: (last?.value ?? -1) + 1,
      });
    }
  } catch (error) {
    await discardUploads();
    if (!isUniqueViolation(error)) throw error;
    return { fieldErrors: { slug: "Já existe uma categoria com este slug nesta edição." } };
  }
  if (currentImage !== image.url) await deleteStoredImage(currentImage);
  if (currentBanner !== banner.url) await deleteStoredImage(currentBanner);

  refresh();
  return { ok: true, message: "Categoria salva." };
}

export async function deleteCategory(id: number): Promise<ActionResult<null>> {
  await requireAdmin("/admin/categorias");
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return notFoundResult;

  const db = await getDb();
  const [deleted] = await db
    .delete(categories)
    .where(eq(categories.id, parsed.data))
    .returning({ imageUrl: categories.imageUrl, bannerUrl: categories.bannerUrl });
  if (!deleted) return notFoundResult;
  await Promise.all([deleted.imageUrl, deleted.bannerUrl].map(deleteStoredImage));

  refresh();
  return { ok: true, data: null };
}

/** Grava a nova ordem; `ids` traz todas as categorias da edição ativa. */
export async function reorderCategories(ids: number[]): Promise<ActionResult<null>> {
  await requireAdmin("/admin/categorias");
  const parsed = categoryOrderSchema.safeParse(ids);
  if (!parsed.success) return { ok: false, error: "invalid", message: "Ordem inválida." };

  const outdated: ActionResult<null> = {
    ok: false,
    error: "conflict",
    message: "A lista mudou. Recarregue a página.",
  };
  const edition = await getActiveEdition();
  if (!edition) return outdated;

  const db = await getDb();
  const list = await db
    .select({ id: categories.id, sortOrder: categories.sortOrder })
    .from(categories)
    .where(eq(categories.editionId, edition.id));
  const currentOrder = new Map(list.map((category) => [category.id, category.sortOrder]));
  if (list.length !== parsed.data.length || parsed.data.some((id) => !currentOrder.has(id))) {
    return outdated;
  }

  // Renumera só o que mudou (corrige também valores repetidos).
  for (const [sortOrder, id] of parsed.data.entries()) {
    if (currentOrder.get(id) === sortOrder) continue;
    await db.update(categories).set({ sortOrder }).where(eq(categories.id, id));
  }

  refresh();
  return { ok: true, data: null };
}
