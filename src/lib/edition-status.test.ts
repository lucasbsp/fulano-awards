import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { editions } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { effectiveStatusSql, resultsPublicSql, serverNowSql } from "./edition-status";
import { effectiveStatus, resultsArePublic } from "./schedule";
import type { VotingStatus } from "./types";

vi.mock("server-only", () => ({}));

let db: Db;

beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

const HOUR = 3_600_000;

// A regra em SQL e a função pura precisam andar juntas: compara as duas em todas
// as combinações válidas de estado gravado, datas (passado, futuro ou nulo) e publicação.
describe("status efetivo e resultados públicos: SQL = função pura", () => {
  it("dão o mesmo resultado em todas as combinações", async () => {
    const offsets: (number | null)[] = [null, -2, 2];
    const stored: VotingStatus[] = ["draft", "open", "closed"];
    let compared = 0;

    for (const votingStatus of stored) {
      for (const opens of offsets) {
        for (const closes of offsets) {
          for (const hide of [false, true]) {
            for (const results of offsets) {
              // Combinações que as CHECKs do banco recusam não existem.
              if (opens !== null && closes !== null && closes <= opens) continue;
              if (results !== null && !hide) continue;
              if (results !== null && closes !== null && results < closes) continue;
              const date = (hours: number | null) =>
                hours === null ? null : new Date(Date.now() + hours * HOUR);
              const [row] = await db
                .insert(editions)
                .values({
                  name: "Comparação",
                  year: 2026,
                  votingStatus,
                  opensAt: date(opens),
                  closesAt: date(closes),
                  hideResults: hide,
                  resultsAt: date(results),
                })
                .returning({ id: editions.id });
              const [sqlValues] = await db
                .select({
                  status: effectiveStatusSql,
                  public: resultsPublicSql,
                  now: serverNowSql,
                  opensAt: editions.opensAt,
                  closesAt: editions.closesAt,
                  resultsAt: editions.resultsAt,
                })
                .from(editions)
                .where(eq(editions.id, row.id));
              const now = new Date(sqlValues.now);
              const status = effectiveStatus(votingStatus, sqlValues.opensAt, sqlValues.closesAt, now);
              expect(sqlValues.status).toBe(status);
              expect(sqlValues.public).toBe(
                resultsArePublic({ status, hideResults: hide, resultsAt: sqlValues.resultsAt }, now),
              );
              compared++;
            }
          }
        }
      }
    }
    expect(compared).toBeGreaterThan(50);
  }, 120_000);
});
