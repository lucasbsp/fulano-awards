"use server";

import { eq } from "drizzle-orm";
import { refresh, revalidatePath } from "next/cache";
import type { z } from "zod";
import { getDb } from "@/db";
import { aboutSettings } from "@/db/schema";
import { type StoredAboutWork, workImageField } from "@/lib/about";
import { requireAdmin } from "@/lib/dal";
import { deleteStoredImage, resolveImage } from "@/lib/storage";
import type { FormState } from "@/lib/types";
import { aboutSchema, textField } from "@/lib/validation";

const WORK_KEY = /^[A-Za-z0-9_-]{1,40}$/;

/** Erros por caminho completo (`works.2.title`), para marcar o item certo da lista. */
function pathErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    result[issue.path.map(String).join(".") || "form"] ??= issue.message;
  }
  return result;
}

function parsePayload(formData: FormData): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(textField(formData, "payload"));
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Grava a área "Sobre". Os campos de texto chegam em `payload` (JSON) e as
 * imagens nos campos do ImageField: `avatar*` e `workImage_<chave>*`. Cada
 * destaque informa a `key` do seu campo de imagem e `prevIndex`, a posição que
 * ele tinha na lista gravada (para manter a capa atual).
 */
export async function saveAbout(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/sobre");

  const payload = parsePayload(formData);
  if (!payload) return { fieldErrors: { form: "Não foi possível ler o formulário." } };

  const rawWorks = Array.isArray(payload.works) ? payload.works : [];
  const meta = rawWorks.map((work: unknown) => {
    const item = (work ?? {}) as { key?: unknown; prevIndex?: unknown };
    return {
      key: typeof item.key === "string" && WORK_KEY.test(item.key) ? item.key : null,
      prevIndex: Number.isInteger(item.prevIndex) ? (item.prevIndex as number) : null,
    };
  });

  const parsed = aboutSchema.safeParse(payload);
  if (!parsed.success) return { fieldErrors: pathErrors(parsed.error) };
  const data = parsed.data;
  const keys = meta.map((item) => item.key);
  if (keys.some((key) => key === null) || new Set(keys).size !== keys.length) {
    return { fieldErrors: { form: "Não foi possível ler os destaques. Recarregue a página." } };
  }

  const db = await getDb();
  const [current] = await db
    .select({ avatarUrl: aboutSettings.avatarUrl, works: aboutSettings.works })
    .from(aboutSettings)
    .where(eq(aboutSettings.id, 1));
  const currentAvatar = current?.avatarUrl ?? null;
  const currentWorks = Array.isArray(current?.works) ? current.works : [];

  /** Arquivos criados agora: saem de novo se algo falhar. */
  const uploaded: string[] = [];
  const dropUploaded = () => Promise.all(uploaded.map((url) => deleteStoredImage(url)));
  const fieldErrors: Record<string, string> = {};
  const claimed = new Set<number>();
  let avatarUrl: string | null = null;
  const works: StoredAboutWork[] = [];

  try {
    const avatar = await resolveImage(formData, "avatar", currentAvatar, "about");
    if (avatar.ok) {
      avatarUrl = avatar.url;
      if (avatar.uploaded) uploaded.push(avatar.uploaded);
    } else {
      fieldErrors.avatar = avatar.message;
    }

    for (const [index, work] of data.works.entries()) {
      const { key, prevIndex } = meta[index];
      // Cada capa gravada só pode ser reaproveitada por um destaque.
      const reusable = prevIndex !== null && !claimed.has(prevIndex) ? prevIndex : null;
      if (reusable !== null) claimed.add(reusable);
      const currentImage = reusable !== null ? (currentWorks[reusable]?.imageUrl ?? null) : null;

      const image = await resolveImage(formData, workImageField(key!), currentImage, "about");
      if (image.ok) {
        if (image.uploaded) uploaded.push(image.uploaded);
        works.push({ ...work, imageUrl: image.url });
      } else {
        fieldErrors[`works.${index}.image`] = image.message;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      await dropUploaded();
      return { fieldErrors };
    }

    const values = {
      enabled: data.enabled,
      placement: data.placement,
      displayName: data.displayName || null,
      tagline: data.tagline || null,
      avatarUrl,
      avatarShape: data.avatarShape,
      bio: data.bio,
      primaryButtonLabel: data.primaryButtonLabel || null,
      primaryButtonUrl: data.primaryButtonUrl || null,
      links: data.links,
      works,
      updatedAt: new Date(),
    };
    await db
      .insert(aboutSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: aboutSettings.id, set: values });
  } catch (error) {
    // O que foi enviado agora não chegou a ser gravado no banco.
    await dropUploaded();
    throw error;
  }

  // Só agora, com tudo gravado, os arquivos substituídos ou removidos podem sair.
  const kept = new Set([avatarUrl, ...works.map((work) => work.imageUrl)]);
  const old = [currentAvatar, ...currentWorks.map((work) => work?.imageUrl ?? null)];
  for (const url of new Set(old)) {
    if (url && !kept.has(url)) await deleteStoredImage(url);
  }

  refresh();
  for (const path of ["/", "/sobre", "/resultados", "/admin/sobre"]) revalidatePath(path);
  return { ok: true, message: "Área Sobre salva." };
}
