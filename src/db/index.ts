// Sem "server-only": o seed (scripts/seed.ts) também importa este módulo.
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

type Connection = { db: Db; close: () => Promise<void> };

const globalForDb = globalThis as typeof globalThis & {
  dbConnection?: Promise<Connection>;
};

async function connect(): Promise<Connection> {
  const url = process.env.DATABASE_URL;

  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    return { db: drizzle(neon(url), { schema }), close: async () => {} };
  }

  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL não definida: o PGlite é só para desenvolvimento local.");
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const client = new PGlite(process.env.PGLITE_DATA_DIR || ".pglite");
  await client.waitReady;
  return { db: drizzle(client, { schema }), close: () => client.close() };
}

function getConnection(): Promise<Connection> {
  globalForDb.dbConnection ??= connect().catch((error: unknown) => {
    globalForDb.dbConnection = undefined;
    throw error;
  });
  return globalForDb.dbConnection;
}

export async function getDb(): Promise<Db> {
  return (await getConnection()).db;
}

/** Só para scripts: fecha o banco para o PGlite gravar tudo antes de sair. */
export async function closeDb(): Promise<void> {
  if (!globalForDb.dbConnection) return;
  const connection = await globalForDb.dbConnection;
  globalForDb.dbConnection = undefined;
  await connection.close();
}
