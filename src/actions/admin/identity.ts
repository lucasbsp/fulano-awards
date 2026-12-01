"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { getDb } from "@/db";
import { editions, siteSettings } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { deleteStoredImage, resolveImage } from "@/lib/storage";
import type { ActionResult, FormState } from "@/lib/types";
import { fieldErrorsFrom, identitySchema, idSchema, textField } from "@/lib/validation";

const EDITION_CHANGED = "A edição ativa mudou. Recarregue a página.";

/** A edição só pode ser alterada por aqui enquanto for a ativa. */
const activeEdition = (id: number) => and(eq(editions.id, id), eq(editions.isActive, true));

/**
 * Grava título, cor primária e logotipo do site e, com `editionId`, a cor e o
 * banner da edição ativa. Campo vazio volta ao padrão (nulo).
 */
export async function saveIdentity(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/identidade");
  const parsed = identitySchema.safeParse({
    siteName: textField(formData, "siteName"),
    primaryColor: textField(formData, "primaryColor"),
    editionId: textField(formData, "editionId"),
    accentColor: textField(formData, "accentColor"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { siteName, primaryColor, editionId, accentColor } = parsed.data;

  const db = await getDb();
  // Confere antes de enviar qualquer arquivo.
  let currentBanner: string | null = null;
  if (editionId) {
    const [edition] = await db
      .select({ bannerUrl: editions.bannerUrl })
      .from(editions)
      .where(activeEdition(editionId));
    if (!edition) return { message: EDITION_CHANGED };
    currentBanner = edition.bannerUrl;
  }
  const [current] = await db
    .select({ logoUrl: siteSettings.logoUrl })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1));
  const currentLogo = current?.logoUrl ?? null;

  /** Arquivos enviados agora e ainda não gravados no banco. */
  const pending = new Set<string>();
  const discardPending = () => Promise.all([...pending].map(deleteStoredImage));
  let logoUrl: string | null;
  let bannerUrl: string | null = null;
  try {
    const logo = await resolveImage(formData, "logo", currentLogo, "logos");
    if (!logo.ok) return { fieldErrors: { logo: logo.message } };
    if (logo.uploaded) pending.add(logo.uploaded);
    logoUrl = logo.url;

    // Sem transação no Neon (HTTP): primeiro a edição, que pode ter deixado de ser a ativa.
    if (editionId) {
      const banner = await resolveImage(formData, "banner", currentBanner, "banners");
      if (!banner.ok) {
        await discardPending();
        return { fieldErrors: { banner: banner.message } };
      }
      if (banner.uploaded) pending.add(banner.uploaded);
      bannerUrl = banner.url;

      const updated = await db
        .update(editions)
        .set({ accentColor, bannerUrl })
        .where(activeEdition(editionId))
        .returning({ id: editions.id });
      if (updated.length === 0) {
        await discardPending();
        return { message: EDITION_CHANGED };
      }
      if (banner.uploaded) pending.delete(banner.uploaded);
    }

    const values = { siteName, primaryColor, logoUrl, updatedAt: new Date() };
    await db
      .insert(siteSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: siteSettings.id, set: values });
  } catch (error) {
    await discardPending();
    throw error;
  }
  // Só agora, com tudo gravado, os arquivos substituídos podem sair.
  if (currentLogo !== logoUrl) await deleteStoredImage(currentLogo);
  if (editionId && currentBanner !== bannerUrl) await deleteStoredImage(currentBanner);

  refresh();
  return { ok: true, message: "Identidade visual salva." };
}

/**
 * Volta o site ao padrão e, com `editionId`, também a cor e o banner da edição
 * ativa. Apaga o logotipo e o banner enviados.
 */
export async function resetIdentity(editionId: number | null): Promise<ActionResult<null>> {
  await requireAdmin("/admin/identidade");
  const parsed = idSchema.nullable().safeParse(editionId);
  if (!parsed.success) return { ok: false, error: "invalid", message: "Edição não encontrada." };
  const id = parsed.data;

  const db = await getDb();
  let currentBanner: string | null = null;
  if (id !== null) {
    const [edition] = await db
      .select({ bannerUrl: editions.bannerUrl })
      .from(editions)
      .where(activeEdition(id));
    if (!edition) return { ok: false, error: "conflict", message: EDITION_CHANGED };
    currentBanner = edition.bannerUrl;
    await db.update(editions).set({ accentColor: null, bannerUrl: null }).where(activeEdition(id));
  }

  const [current] = await db
    .select({ logoUrl: siteSettings.logoUrl })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1));
  // Sem linha gravada já é o padrão: o update não encontra nada.
  await db
    .update(siteSettings)
    .set({ siteName: null, primaryColor: null, logoUrl: null, updatedAt: new Date() })
    .where(eq(siteSettings.id, 1));

  await Promise.all([current?.logoUrl, currentBanner].map(deleteStoredImage));

  refresh();
  return { ok: true, data: null };
}
