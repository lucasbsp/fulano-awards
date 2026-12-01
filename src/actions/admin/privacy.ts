"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { getDb } from "@/db";
import { privacySettings } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import type { ActionResult, FormState } from "@/lib/types";
import { fieldErrorsFrom, privacySchema, textField } from "@/lib/validation";

/** Grava o e-mail de contato e o texto. Nulo = sem e-mail / texto padrão. */
export async function savePrivacy(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/privacidade");
  const parsed = privacySchema.safeParse({
    contactEmail: textField(formData, "contactEmail"),
    body: textField(formData, "body"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const db = await getDb();
  const values = { ...parsed.data, updatedAt: new Date() };
  await db
    .insert(privacySettings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: privacySettings.id, set: values });

  refresh();
  return { ok: true, message: "Política de privacidade salva." };
}

/** Volta só o texto ao padrão; o e-mail fica. */
export async function resetPrivacyText(): Promise<ActionResult<null>> {
  await requireAdmin("/admin/privacidade");

  const db = await getDb();
  // Sem linha gravada já é o padrão: o update não encontra nada.
  await db
    .update(privacySettings)
    .set({ body: null, updatedAt: new Date() })
    .where(eq(privacySettings.id, 1));

  refresh();
  return { ok: true, data: null };
}
