// Apoio aos testes de actions: um PGlite em memória com as migrations reais.
import { migrate } from "drizzle-orm/pglite/migrator";
import { vi } from "vitest";
import { getDb, type Db } from "@/db";

export async function createTestDb(): Promise<Db> {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("PGLITE_DATA_DIR", "memory://");
  const db = await getDb();
  await migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder: "drizzle" });
  return db;
}
