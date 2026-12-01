// Cria e atualiza as tabelas quando a Vercel publica o site (script "vercel-build").
// Só age no deploy de produção: prévias de outras branches usam o mesmo banco e
// não podem mexer nele. `npm run build` no computador não passa por aqui.
import { pathToFileURL } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

/**
 * Devolve a URL do banco a atualizar, ou `null` quando não é para fazer nada.
 * @param {Record<string, string | undefined>} env
 */
export function migrationTarget(env) {
  if (env.VERCEL_ENV !== "production") return null;
  const url = env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "Falta a variável DATABASE_URL. Na Vercel, abra Settings > Environment Variables, " +
        "cadastre a URL do Neon e faça o Redeploy.",
    );
  }
  if (!/^postgres(ql)?:\/\//.test(url)) {
    throw new Error(
      "DATABASE_URL não parece uma URL do Neon: ela começa com postgresql:// " +
        "(sem aspas e sem a palavra psql na frente).",
    );
  }
  return url;
}

async function main() {
  const url = migrationTarget(process.env);
  if (!url) {
    console.log("Banco: nada a fazer (só o deploy de produção atualiza as tabelas).");
    return;
  }

  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 30_000 });
  await client.connect();
  try {
    // Aplica só o que falta, tudo em uma transação.
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
    console.log("Banco: tabelas atualizadas.");
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    // Só a mensagem: o erro completo poderia levar a URL (com senha) para o log.
    console.error(`Banco: não foi possível atualizar as tabelas. ${error.message}`);
    process.exit(1);
  });
}
