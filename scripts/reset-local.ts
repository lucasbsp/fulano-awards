// Apaga o banco PGlite local. Recusa rodar com DATABASE_URL definida, para que o
// migrate/seed seguintes nunca atinjam um banco remoto por engano.
import "./load-env";
import { rmSync } from "node:fs";

if (process.env.DATABASE_URL) {
  console.error("db:reset:local é só para o PGlite; remova DATABASE_URL antes de rodar.");
  process.exit(1);
}

const dir = process.env.PGLITE_DATA_DIR || ".pglite";
rmSync(dir, { recursive: true, force: true });
console.log(`Banco local apagado (${dir}).`);
