import { defineConfig } from "drizzle-kit";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Sem .env.local: usa só as variáveis de ambiente.
}

const url = process.env.DATABASE_URL;
const base = {
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
} as const;

export default defineConfig(
  url
    ? { ...base, dbCredentials: { url } }
    : {
        ...base,
        driver: "pglite",
        dbCredentials: { url: process.env.PGLITE_DATA_DIR || ".pglite" },
      },
);
