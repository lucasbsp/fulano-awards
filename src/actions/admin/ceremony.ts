"use server";

import { and, eq, isNull, or, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { getDb } from "@/db";
import { categories, editions } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { revealRunning } from "@/lib/live-reveal-sql";
import { getActiveEdition } from "@/lib/queries";
import type { ActionResult } from "@/lib/types";
import { categoryOrderSchema, revealedIdsSchema } from "@/lib/validation";

/**
 * Grava a ordem de revelação do modo cerimônia na edição ativa. Vêm só as
 * categorias com voto; a ordem da página (`sort_order`) não muda.
 */
export async function saveCeremonyOrder(ids: number[]): Promise<ActionResult<null>> {
  await requireAdmin("/cerimonia");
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
  const rows = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.editionId, edition.id));
  const existing = new Set(rows.map((row) => row.id));
  if (parsed.data.some((id) => !existing.has(id))) return outdated;

  await db.update(editions).set({ ceremonyOrder: parsed.data }).where(eq(editions.id, edition.id));

  refresh();
  return { ok: true, data: null };
}

/** A edição ativa encerrada, a única que pode ter revelação ao vivo. */
async function closedEdition() {
  const edition = await getActiveEdition();
  return edition?.votingStatus === "closed" ? edition : null;
}

const notClosed: ActionResult<null> = {
  ok: false,
  error: "conflict",
  message: "A votação não está mais encerrada. Recarregue a página.",
};

const stopped: ActionResult<null> = {
  ok: false,
  error: "conflict",
  message: "A revelação ao vivo foi encerrada no painel.",
};

const done: ActionResult<null> = { ok: true, data: null };

/**
 * Liga a revelação ao vivo sem apagar o que já foi liberado. `stamp` é a última
 * interrupção que a tela de preparo viu: se o admin interrompeu depois, não liga
 * (mesmo numa nova tentativa). Com os resultados já públicos não há o que fazer
 * (vale também para as outras duas ações).
 */
export async function startLiveReveal(stamp: number | null): Promise<ActionResult<null>> {
  await requireAdmin("/cerimonia");
  const edition = await closedEdition();
  if (!edition) return notClosed;
  if (edition.resultsPublic) return done;

  const seen = typeof stamp === "number" && Number.isSafeInteger(stamp) ? stamp : null;
  const db = await getDb();
  const updated = await db
    .update(editions)
    .set({
      liveRevealIds: sql`case when ${revealRunning} then ${editions.liveRevealIds} else '[]'::jsonb end`,
    })
    .where(
      and(
        eq(editions.id, edition.id),
        eq(editions.isActive, true),
        or(
          isNull(editions.liveRevealIds),
          revealRunning,
          seen === null ? undefined : sql`${editions.liveRevealIds} = to_jsonb(${seen}::bigint)`,
        ),
      ),
    )
    .returning({ id: editions.id });
  if (updated.length === 0) return stopped;

  refresh();
  return done;
}

/**
 * Libera categorias no site. Vem a lista acumulada da apresentação e o banco faz
 * a união, sem mudar a ordem do que já saiu: repetir é inofensivo e uma chamada
 * perdida se recupera na seguinte.
 */
export async function revealLive(ids: number[]): Promise<ActionResult<null>> {
  await requireAdmin("/cerimonia");
  const parsed = revealedIdsSchema.safeParse(ids);
  if (!parsed.success) return { ok: false, error: "invalid", message: "Dados inválidos." };
  const edition = await closedEdition();
  if (!edition) return notClosed;
  if (edition.resultsPublic) return done;

  const db = await getDb();
  const rows = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.editionId, edition.id));
  const existing = new Set(rows.map((row) => row.id));
  const list = JSON.stringify([...new Set(parsed.data.filter((id) => existing.has(id)))]);

  // União num só UPDATE: duas chamadas ao mesmo tempo não se sobrescrevem.
  const updated = await db
    .update(editions)
    .set({
      liveRevealIds: sql`${editions.liveRevealIds} || coalesce(
        (select jsonb_agg(item.value order by item.position)
           from jsonb_array_elements(${list}::jsonb) with ordinality as item(value, position)
          where not ${editions.liveRevealIds} @> item.value),
        '[]'::jsonb)`,
    })
    // Sem revelação (ocultada no painel durante a apresentação), não recomeça sozinha.
    .where(and(eq(editions.id, edition.id), revealRunning))
    .returning({ id: editions.id });
  if (updated.length === 0) return stopped;

  refresh();
  return done;
}

/** Fim da apresentação: publica todos os resultados e encerra a revelação. */
export async function finishLiveReveal(): Promise<ActionResult<null>> {
  await requireAdmin("/cerimonia");
  const edition = await closedEdition();
  if (!edition) return notClosed;
  if (edition.resultsPublic) return done;

  const db = await getDb();
  const updated = await db
    .update(editions)
    // Grava o "encerrada" que já vale pelo relógio, como na publicação pelo painel.
    .set({ votingStatus: "closed", hideResults: false, resultsAt: null, liveRevealIds: null })
    .where(and(eq(editions.id, edition.id), revealRunning))
    .returning({ id: editions.id });
  if (updated.length === 0) return stopped;

  refresh();
  return done;
}
