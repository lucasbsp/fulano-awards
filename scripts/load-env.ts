// Importar antes de tudo nos scripts. Não sobrescreve variáveis já definidas.
try {
  process.loadEnvFile(".env.local");
} catch {
  // Sem .env.local: usa só as variáveis de ambiente.
}
