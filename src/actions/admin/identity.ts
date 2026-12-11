"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { getDb } from "@/db";
import { siteSettings } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { deleteStoredImage, resolveImage } from "@/lib/storage";
import type { ActionResult, FormState } from "@/lib/types";
import { fieldErrorsFrom, identitySchema, textField } from "@/lib/validation";

/**
 * Grava título, cor primária, logotipo e ícone do site. Campo vazio volta ao padrão
 * (nulo). A cor e o banner da edição são editados em Edições.
 */
export async function saveIdentity(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/identidade");
  const parsed = identitySchema.safeParse({
    siteName: textField(formData, "siteName"),
    primaryColor: textField(formData, "primaryColor"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { siteName, primaryColor } = parsed.data;

  const db = await getDb();
  const [current] = await db
    .select({ logoUrl: siteSettings.logoUrl, faviconUrl: siteSettings.faviconUrl })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1));
  const currentLogo = current?.logoUrl ?? null;
  const currentFavicon = current?.faviconUrl ?? null;

  const uploaded: string[] = [];
  let logoUrl: string | null;
  let faviconUrl: string | null;
  try {
    const logo = await resolveImage(formData, "logo", currentLogo, "logos");
    if (!logo.ok) return { fieldErrors: { logo: logo.message } };
    if (logo.uploaded) uploaded.push(logo.uploaded);
    logoUrl = logo.url;

    const favicon = await resolveImage(formData, "favicon", currentFavicon, "favicons");
    if (!favicon.ok) {
      for (const url of uploaded) await deleteStoredImage(url);
      return { fieldErrors: { favicon: favicon.message } };
    }
    if (favicon.uploaded) uploaded.push(favicon.uploaded);
    faviconUrl = favicon.url;

    const values = { siteName, primaryColor, logoUrl, faviconUrl, updatedAt: new Date() };
    await db
      .insert(siteSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: siteSettings.id, set: values });
  } catch (error) {
    // O arquivo enviado agora não chegou a ser gravado no banco.
    for (const url of uploaded) await deleteStoredImage(url);
    throw error;
  }
  // Só agora, com tudo gravado, o arquivo substituído pode sair.
  if (currentLogo !== logoUrl) await deleteStoredImage(currentLogo);
  if (currentFavicon !== faviconUrl) await deleteStoredImage(currentFavicon);

  refresh();
  return { ok: true, message: "Identidade visual salva." };
}

/**
 * Volta o título, a cor primária, o logotipo e o ícone do site ao padrão e
 * apaga o logotipo e o ícone enviados. Não mexe nas edições.
 */
export async function resetIdentity(): Promise<ActionResult<null>> {
  await requireAdmin("/admin/identidade");

  const db = await getDb();
  const [current] = await db
    .select({ logoUrl: siteSettings.logoUrl, faviconUrl: siteSettings.faviconUrl })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1));
  // Sem linha gravada já é o padrão: o update não encontra nada.
  await db
    .update(siteSettings)
    .set({ siteName: null, primaryColor: null, logoUrl: null, faviconUrl: null, updatedAt: new Date() })
    .where(eq(siteSettings.id, 1));

  await deleteStoredImage(current?.logoUrl);
  await deleteStoredImage(current?.faviconUrl);

  refresh();
  return { ok: true, data: null };
}
