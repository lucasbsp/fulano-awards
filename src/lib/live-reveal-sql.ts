import { sql } from "drizzle-orm";
import { editions } from "@/db/schema";

/**
 * Valor de `live_reveal_ids` quando o admin interrompe a revelação (mudança de
 * status, publicação ou ativação). A lista vira um número, a marca da
 * interrupção: uma apresentação que não a viu não consegue religar a revelação.
 */
export const interruptedReveal = sql`case when jsonb_typeof(${editions.liveRevealIds}) = 'array'
  then to_jsonb(floor(extract(epoch from clock_timestamp()) * 1000)::bigint)
  else ${editions.liveRevealIds} end`;

/** Há revelação em andamento. */
export const revealRunning = sql`jsonb_typeof(${editions.liveRevealIds}) = 'array'`;
