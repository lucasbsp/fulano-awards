"use server";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, categoryGames, editions, votes } from "@/db/schema";
import { getViewer } from "@/lib/dal";
import { effectiveStatusSql } from "@/lib/edition-status";
import { isForeignKeyViolation } from "@/lib/db-errors";
import type { ActionResult } from "@/lib/types";
import { voteSchema } from "@/lib/validation";

const unauthenticated: ActionResult<null> = {
  ok: false,
  error: "unauthenticated",
  message: "Entre para votar.",
};

const invalid: ActionResult<null> = {
  ok: false,
  error: "invalid",
  message: "Voto inválido. Recarregue a página.",
};

/** Cria ou troca o voto da pessoa na categoria. Não revalida a página. */
export async function castVote(input: {
  categoryId: number;
  gameId: number;
}): Promise<ActionResult<null>> {
  // getViewer, e não requireUser: a tela precisa receber "unauthenticated".
  const viewer = await getViewer();
  if (!viewer) return unauthenticated;

  const parsed = voteSchema.safeParse(input);
  if (!parsed.success) return invalid;
  const { categoryId, gameId } = parsed.data;

  const db = await getDb();
  const [nominee] = await db
    .select({ isActive: editions.isActive, status: effectiveStatusSql })
    .from(categoryGames)
    .innerJoin(categories, eq(categories.id, categoryGames.categoryId))
    .innerJoin(editions, eq(editions.id, categories.editionId))
    .where(and(eq(categoryGames.categoryId, categoryId), eq(categoryGames.gameId, gameId)))
    .limit(1);

  if (!nominee) return invalid;
  if (!nominee.isActive || nominee.status !== "open") {
    return { ok: false, error: "voting_closed", message: "A votação não está aberta." };
  }

  try {
    await db
      .insert(votes)
      .values({ userId: viewer.id, categoryId, gameId })
      .onConflictDoUpdate({
        target: [votes.userId, votes.categoryId],
        set: { gameId, updatedAt: new Date() },
      });
  } catch (error) {
    // Sessão (JWT) de um usuário que não existe mais no banco.
    if (isForeignKeyViolation(error)) return unauthenticated;
    throw error;
  }

  return { ok: true, data: null };
}

/** Retira o voto da pessoa na categoria; sem voto, não faz nada. Não revalida a página. */
export async function removeVote(input: { categoryId: number }): Promise<ActionResult<null>> {
  const viewer = await getViewer();
  if (!viewer) return unauthenticated;

  const parsed = voteSchema.pick({ categoryId: true }).safeParse(input);
  if (!parsed.success) return invalid;
  const { categoryId } = parsed.data;

  const db = await getDb();
  const [category] = await db
    .select({ isActive: editions.isActive, status: effectiveStatusSql })
    .from(categories)
    .innerJoin(editions, eq(editions.id, categories.editionId))
    .where(eq(categories.id, categoryId))
    .limit(1);

  if (!category) return invalid;
  if (!category.isActive || category.status !== "open") {
    return { ok: false, error: "voting_closed", message: "A votação não está aberta." };
  }

  await db.delete(votes).where(and(eq(votes.userId, viewer.id), eq(votes.categoryId, categoryId)));

  return { ok: true, data: null };
}
