# Guia de desenvolvimento

Next.js (App Router), TypeScript, Tailwind, Drizzle e Auth.js. Especificação em [SPEC.md](SPEC.md). Para publicar um site, veja o [Guia de publicação](GUIA-PUBLICAR.md).

> **Windows PowerShell:** se aparecer "a execução de scripts foi desabilitada neste sistema", use `npm.cmd` e `npx.cmd` no lugar de `npm` e `npx`.

## Rodar no seu computador

Você precisa do [Node.js](https://nodejs.org) (LTS atual) e do [Git](https://git-scm.com).

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Copie o arquivo de configuração:

   ```bash
   cp .env.example .env.local
   ```

3. Gere um segredo:

   ```bash
   node -e "console.log(require('crypto').randomBytes(33).toString('base64'))"
   ```

4. Preencha o `.env.local`:

   ```
   AUTH_SECRET=o-texto-gerado-no-passo-3
   AUTH_DEV_LOGIN=true
   ADMIN_EMAILS=seu-email@gmail.com
   ```

   Deixe `DATABASE_URL` vazia: o projeto usa um banco local na pasta `.pglite`, sem instalar nada.

5. Crie o banco com dados de exemplo. **Este comando apaga o banco local**, se já existir.

   ```bash
   npm run db:reset:local
   ```

6. Inicie e abra <http://localhost:3000>:

   ```bash
   npm run dev
   ```

Em `/entrar`, o login de desenvolvimento aceita qualquer e-mail, sem senha. Use o mesmo e-mail de `ADMIN_EMAILS` para ver o **Painel**. Esse login nunca funciona no site publicado.

O banco local aceita um programa por vez: pare o `npm run dev` antes de rodar `db:migrate`, `db:seed` ou `db:reset:local`.

Para testar o login com Google no computador, preencha `AUTH_GOOGLE_ID` e `AUTH_GOOGLE_SECRET` e cadastre no Google o endereço `http://localhost:3000/api/auth/callback/google`.

## Verificações

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Mudanças no banco (migrations)

1. Altere `src/db/schema.ts` e gere o arquivo:

   ```bash
   npm run db:generate
   ```

2. Aplique no banco local, com o `npm run dev` parado:

   ```bash
   npm run db:migrate
   ```

3. Faça commit dos arquivos da pasta `drizzle/`.

**Em produção não há passo manual.** Na Vercel, o script `vercel-build` roda `scripts/vercel-migrate.mjs` antes do `next build`:

- só no deploy de **produção**; prévias de outras branches não tocam no banco;
- aplica apenas o que falta, em uma transação;
- se falhar, o deploy para e o site anterior continua no ar.

A migration é aplicada **antes** de a versão nova entrar no ar, e continua aplicada se o build falhar depois. Por isso, prefira mudanças que a versão antiga tolere (criar tabela ou coluna opcional). Para remover ou renomear, faça em duas publicações.

Se um ambiente de prévia precisar de tabelas, dê a ele outro banco e rode `npm run db:migrate` com a URL desse banco.

Não coloque a URL de produção no `.env.local`: o site local passaria a mexer nos dados de verdade. Não rode `db:seed` em produção.

## Publicação

Cada envio para a branch `main` publica o site.

## Variáveis de ambiente

| Nome | Onde | Para quê |
|---|---|---|
| `AUTH_SECRET` | local e Vercel | protege a sessão (obrigatória) |
| `DATABASE_URL` | Vercel | banco Neon (URL com pooling) |
| `ADMIN_EMAILS` | local e Vercel | quem é administrador |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Vercel (local é opcional) | login com Google |
| `BLOB_STORE_ID` ou `BLOB_READ_WRITE_TOKEN` | Vercel (criada ao conectar o Blob) | envio de imagens |
| `AUTH_DEV_LOGIN` | **só local** | login sem senha no `npm run dev` |
| `PGLITE_DATA_DIR` | só local | pasta do banco local (padrão `.pglite`) |
| `AUTH_TRUST_HOST` | só local | `true` apenas para testar com `npm start` |
