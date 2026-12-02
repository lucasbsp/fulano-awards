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
 * Grava título, cor primária e logotipo do site. Campo vazio volta ao padrão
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
    .select({ logoUrl: siteSettings.logoUrl })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1));
  const currentLogo = current?.logoUrl ?? null;

  let uploaded: string | null | undefined;
  let logoUrl: string | null;
  try {
    const logo = await resolveImage(formData, "logo", currentLogo, "logos");
    if (!logo.ok) return { fieldErrors: { logo: logo.message } };
    uploaded = logo.uploaded;
    logoUrl = logo.url;

    const values = { siteName, primaryColor, logoUrl, updatedAt: new Date() };
    await db
      .insert(siteSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: siteSettings.id, set: values });
  } catch (error) {
    // O arquivo enviado agora não chegou a ser gravado no banco.
    if (uploaded) await deleteStoredImage(uploaded);
    throw error;
  }
  // Só agora, com tudo gravado, o arquivo substituído pode sair.
  if (currentLogo !== logoUrl) await deleteStoredImage(currentLogo);

  refresh();
  return { ok: true, message: "Identidade visual salva." };
}

/**
 * Volta o título, a cor primária e o logotipo do site ao padrão e apaga o
 * logotipo enviado. Não mexe nas edições.
 */
export async function resetIdentity(): Promise<ActionResult<null>> {
  await requireAdmin("/admin/identidade");

  const db = await getDb();
  const [current] = await db
    .select({ logoUrl: siteSettings.logoUrl })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1));
  // Sem linha gravada já é o padrão: o update não encontra nada.
  await db
    .update(siteSettings)
    .set({ siteName: null, primaryColor: null, logoUrl: null, updatedAt: new Date() })
    .where(eq(siteSettings.id, 1));

  await deleteStoredImage(current?.logoUrl);

  refresh();
  return { ok: true, data: null };
}
