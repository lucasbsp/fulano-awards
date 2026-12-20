import "server-only";
import { sql } from "drizzle-orm";
import { editions } from "@/db/schema";
import type { VotingStatus } from "./types";

// Ponto único do status efetivo no SQL, com o relógio do banco (now()). Mesma
// regra de `effectiveStatus` em src/lib/schedule.ts (documentada lá).
export const effectiveStatusSql = sql<VotingStatus>`(case
  when ${editions.votingStatus} = 'open' and ${editions.closesAt} <= now() then 'closed'
  when ${editions.votingStatus} = 'draft' and ${editions.opensAt} is not null then
    case
      when ${editions.closesAt} <= now() then 'closed'
      when ${editions.opensAt} <= now() then 'open'
      else 'draft'
    end
  else ${editions.votingStatus}::text
end)`;

/** Hora atual do banco, como ISO UTC. */
export const serverNowSql = sql<string>`to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

// Resultados públicos, com o relógio do banco. Mesma regra de `resultsArePublic`
// em src/lib/schedule.ts: status efetivo "closed" e (não oculto, ou data de
// publicação já vencida; igualdade conta como vencida).
export const resultsPublicSql = sql<boolean>`((${effectiveStatusSql}) = 'closed' and (
  ${editions.hideResults} = false
  or (${editions.resultsAt} is not null and ${editions.resultsAt} <= now())
))`;
