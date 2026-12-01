import { describe, expect, it } from "vitest";
import { migrationTarget } from "../../scripts/vercel-migrate.mjs";

const url = "postgresql://usuario:senha@host-pooler.exemplo.com/neondb";

describe("migrationTarget", () => {
  it("atualiza o banco no deploy de produção", () => {
    expect(migrationTarget({ VERCEL_ENV: "production", DATABASE_URL: ` ${url} ` })).toBe(url);
  });

  it.each([undefined, "preview", "development"])("não mexe no banco com VERCEL_ENV=%s", (env) => {
    expect(migrationTarget({ VERCEL_ENV: env, DATABASE_URL: url })).toBeNull();
  });

  it("para o deploy sem a URL do banco", () => {
    expect(() => migrationTarget({ VERCEL_ENV: "production" })).toThrow("DATABASE_URL");
  });

  it.each([`"${url}"`, `psql '${url}'`])("recusa a URL colada errada, sem repeti-la", (value) => {
    const run = () => migrationTarget({ VERCEL_ENV: "production", DATABASE_URL: value });
    expect(run).toThrow("postgresql://");
    expect(run).not.toThrow("senha");
  });
});
