/** Código SQLSTATE do erro, procurando também nas causas (o Drizzle embrulha o original). */
function sqlState(error: unknown): string | null {
  let current = error;
  for (let depth = 0; depth < 5 && typeof current === "object" && current; depth++) {
    const { code, cause } = current as { code?: unknown; cause?: unknown };
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = cause;
  }
  return null;
}

/** Tabela inexistente: falta aplicar uma migration. */
export function isUndefinedTable(error: unknown): boolean {
  return sqlState(error) === "42P01";
}

/** Coluna inexistente: falta aplicar uma migration. */
export function isUndefinedColumn(error: unknown): boolean {
  return sqlState(error) === "42703";
}

export function isUniqueViolation(error: unknown): boolean {
  return sqlState(error) === "23505";
}

export function isForeignKeyViolation(error: unknown): boolean {
  return sqlState(error) === "23503";
}
