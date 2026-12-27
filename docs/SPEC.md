# Fulano Awards — especificação técnica

Votação de jogos por categoria. Caseiro, grátis, sem manutenção, 100% PT-BR.

## Regras de negócio
- Ver categorias/jogos é público; votar exige login (somente Google; login de dev só local).
- 1 voto por categoria, que pode ser trocado ou retirado enquanto a votação estiver `open`.
- Resultados (total de votos e %) só para admin até a votação ser `closed`; depois são públicos, a menos que o admin os oculte ou agende a publicação (`hide_results`/`results_at`). Empatados são todos vencedores.
- Admin (e-mails em `ADMIN_EMAILS`): CRUD de edições, categorias e jogos; muda status; exporta CSV.
- Categorias do jogo são opcionais (0 ou mais); sem categoria na edição ativa ele não aparece na home, nos resultados nem no CSV. Links de lojas são opcionais (ver "Lojas dos jogos").
- Identidade visual (admin): título, cor primária e logotipo do site; cor e banner por edição (em Edições); cor e imagem por categoria. Campo vazio (nulo) = visual padrão.
- Política de privacidade (admin): e-mail de contato e texto próprios; nenhum e-mail fica no código.
- UI mostra só a edição ativa. Status `draft` (padrão): público vê "A votação ainda não começou". Sem edição ativa, a home anuncia a próxima.

## Arquitetura
- Next 16.4.6 com `cacheComponents` e `partialPrefetching` (manter). Ler `node_modules/next/dist/docs/` antes de codar.
  - `auth()`, `cookies()`, `searchParams`, `params` e banco só dentro de `<Suspense>`; nunca `await auth()` no topo de layout.
  - Toda leitura em `queries.ts` começa com `await connection()`; `getViewer` (dal) também, antes de `auth()` (sem isso o prerender de shell, que já tem cookies, abre o banco e o dev acusa `crypto.getRandomValues()`). Sem `use cache`. Build não toca no banco.
  - Proibido exportar `dynamic`/`revalidate`/`runtime`/`fetchCache`; sem `new Date()`/`randomUUID()` em parte estática.
  - Após mutação: `refresh()` de `next/cache` ou `redirect()`.
  - Não usar `forbidden()`/`unauthorized()`.
  - As páginas de `/admin` exportam `instant = false`: como o título vem do banco (`generateMetadata`) e o AdminGate não renderiza a página para não admin, a validação do dev acusaria erro. Não afeta prerender nem streaming.
- Banco: com `DATABASE_URL` usa `drizzle-orm/neon-http`; sem ela, PGlite em `.pglite` (erro se `process.env.VERCEL`). Singleton em `globalThis`, import dinâmico. Proibido `db.transaction`/`db.batch`.
- Auth.js v5 com `DrizzleAdapter`, sessão **JWT**, config lazy `NextAuth(async () => ...)`.
- `next.config.ts`: manter o existente + `images.unoptimized: true`, `serverExternalPackages: ["@electric-sql/pglite"]`, `experimental.serverActions.bodySizeLimit: "4mb"`.

## Pacotes
```
npm i next-auth@5.0.0-beta.32 @auth/drizzle-adapter@^1.11.3 drizzle-orm@^0.45.4 @neondatabase/serverless@^1.2.2 @vercel/blob@^2.9.0 zod@^4.6.7 server-only
npm i -D drizzle-kit@^0.31.11 @electric-sql/pglite@^0.6.1 pg tsx vitest@^4
npx shadcn@latest add carousel input textarea label dialog badge card skeleton sonner checkbox select
```
(`vitest` fica no 4: o 5 exige `@types/node` >= 22. `next-auth` com versão exata. Se `drizzle-kit migrate` falhar no PGlite 0.6, usar `^0.3`.)
Zod 4: `z.email()`, `z.url()`, `{ error }`, `z.config(z.locales.pt())`.

Scripts: `db:generate`, `db:migrate`, `db:studio`, `db:seed` (`tsx scripts/seed.ts`), `db:reset:local` (apaga `.pglite`, migrate, seed; recusa rodar se houver `DATABASE_URL`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`).

## Schema (`src/db/schema.ts`, nomes SQL snake_case explícitos)
- Auth.js (nomes de propriedades exatamente como o adapter exige): `users(id text uuid, name, email unique, emailVerified, image)`, `accounts(PK provider+providerAccountId, userId FK cascade, type, refresh_token, access_token, expires_at int, token_type, scope, id_token, session_state)`, `sessions(sessionToken PK, userId FK cascade, expires)`, `verificationTokens(PK identifier+token, expires)`.
- Enum `voting_status`: `draft|open|closed`.
- `editions(id identity, name, year int, votingStatus default draft, isActive default false, createdAt)`; índice único parcial `editions_one_active_idx` em `is_active` `WHERE is_active = true`.
- `categories(id identity, editionId FK cascade, slug, name, description?, sortOrder default 0, createdAt)`; único (editionId, slug).
- `games(id identity, name, description?, steamUrl?, steamAppId int unique?, imageUrl not null, createdAt, updatedAt)`.
- `siteSettings(id int PK default 1 check id = 1, siteName?, primaryColor?, logoUrl?, faviconUrl?, updatedAt)`: uma linha; salvar com um único `insert ... onConflictDoUpdate`.
- `privacySettings(id int PK default 1 check id = 1, contactEmail?, body?, updatedAt)` (migration 0004): uma linha; `body` nulo = texto padrão.
- Visual opcional: `editions.accentColor?`, `editions.bannerColor?` (migration 0005; fundo do banner, só sem imagem), `editions.bannerUrl?`, `categories.color?`, `categories.imageUrl?`, `categories.bannerUrl?` (migration 0002), `categories.bannerRepeat boolean not null default false` (migration 0003).
- `categoryGames(categoryId FK cascade, gameId FK cascade, sortOrder; PK (categoryId, gameId))`.
- `votes(userId FK cascade, categoryId, gameId, createdAt, updatedAt; PK (userId, categoryId))` + FK composta `votes_nominee_fk` (categoryId, gameId) → categoryGames, cascade.
- Editar categorias de um jogo é **por diff** (nunca apagar e reinserir: apagaria votos). Exclusões pedem confirmação mostrando quantos votos serão apagados.

## Arquivos
```
drizzle.config.ts (carrega .env.local; sem DATABASE_URL driver pglite)   drizzle/ (migrations)
scripts/seed.ts (1 edição ativa "open", ~5 categorias, ~12 jogos com appIds reais)
.env.example (+ !.env.example no .gitignore; ignorar .pglite/ e public/uploads/)
src/auth.ts
src/db/{schema,index}.ts            index: getDb(), closeDb() (scripts); sem "server-only" (seed importa)
scripts/{load-env,reset-local}.ts
src/lib/types.ts, mock-catalog.ts
src/lib/dal.ts        server-only: getViewer (React cache), requireUser, requireAdmin, getAdminOrNull, isAdminEmail
src/lib/queries.ts    server-only: getActiveCatalog, getMyVotes, getResults, listEditions, listCategories, listGames, getGame
src/lib/steam.ts      puro: parseSteamAppId, steamHeaderUrl, steamCapsuleUrl
src/lib/storage.ts    server-only: saveImage(file, pasta)/deleteStoredImage/resolveImage (Blob se BLOB_STORE_ID ou BLOB_READ_WRITE_TOKEN; senão public/uploads só em dev); pastas covers, banners, categories, logos
src/lib/image-input.ts puro: modo Nenhuma/Link/Enviar, validação de link, o que é arquivo nosso
src/lib/colors.ts     puro: validação #rrggbb, contraste, mistura, tons derivados, CSS da cor primária
src/lib/privacy.ts    puro: texto padrão da política e parser do texto simples (## , - , linha em branco)
src/lib/site.ts       nome padrão ("Fulano Awards") e limite do título
src/lib/{csv,slug,validation}.ts
src/lib/reorder.ts    puro: moveItem, targetIndex, shiftFor (arraste de categorias)
src/lib/search.ts     puro: normalizeText, filterCategories, filterGames
src/lib/skipped.ts    categorias puladas no localStorage (ler, gravar, alternar), sem lançar
src/lib/steam-store.ts server-only: nome do jogo via appdetails da loja Steam
src/test/db.ts        PGlite em memória para os testes de actions
src/actions/{auth,vote}.ts, src/actions/admin/{editions,categories,games,identity,privacy}.ts
src/app: layout (lang pt-BR, Toaster), page (casca + Suspense > HomeContent), not-found, error, global-error,
         entrar/, privacidade/, resultados/, admin/{layout(AdminGate em Suspense),page,categorias,jogos,jogos/novo,jogos/[id],identidade,privacidade},
         api/auth/[...nextauth]/route.ts, api/admin/export/route.ts
src/components: ui/, site-header.tsx (marca e menu em Suspense), site-theme.tsx, awards/, results/, admin/ (color-field, image-field, identity-form, identity-preview, privacy-form, category-preview, sortable-category-list, games-table, quick-add-game, csv-preview)
```

## Auth
- Google só entra se `AUTH_GOOGLE_ID` existir; recusar `email_verified === false`. Qualquer conta Google pode votar.
- Credentials `id: "dev"` só se `NODE_ENV === "development" && AUTH_DEV_LOGIN === "true"`; faz upsert em users por e-mail.
- `pages: { signIn: "/entrar", error: "/entrar" }`. Callback session copia `token.sub` para `user.id`. `isAdmin` nunca vai no token: calcular a cada checagem.
- `getViewer` devolve `{id,name,email,image,isAdmin} | null` (os votos vêm de `getMyVotes`). `requireUser(callbackUrl?)` redireciona para /entrar; `requireAdmin` faz o mesmo e dá `notFound()` para não admin; `getAdminOrNull` é para o route handler.
- /entrar com sessão não redireciona sozinha (evita prender quem tem JWT de usuário apagado): oferece Continuar e Sair.
- Tela /entrar: um cartão (máx. 520 px). No topo, faixa com a arte do hero (banner e cor da edição ativa, se houver; sem a estrela que ficaria atrás do título) e o nome do site como h1. No corpo: frase da situação, erro, botão "Continuar com o Google" no padrão da marca (branco, G em quatro cores), login de desenvolvimento, chips (só com edição não encerrada), "Do Google usamos só nome, e-mail e foto." com link para /privacidade e "Ver os indicados sem entrar".
- /privacidade: política de privacidade (ver a seção própria).
- AdminGate: sem sessão → `redirect("/entrar?callbackUrl=/admin")`; não admin → `notFound()`.

## Server Actions
Tipos: `ActionResult<T> = {ok:true,data:T} | {ok:false,error:"unauthenticated"|"forbidden"|"voting_closed"|"invalid"|"conflict",message}`; `FormState = {ok?,message?,fieldErrors?}`. Toda action valida com Zod e começa com `requireUser`/`requireAdmin`; nunca devolve linhas cruas.
- `castVote({categoryId,gameId})`: uma consulta categoryGames⨝categories⨝editions (sem linha → invalid; edição inativa ou status ≠ open → voting_closed); upsert em votes. Erro FK 23503 → unauthenticated. Sem refresh.
- `removeVote({categoryId})`: sem sessão → unauthenticated; categoria inexistente → invalid; edição inativa ou status ≠ open → voting_closed; apaga só o voto da própria pessoa naquela categoria; sem voto → ok. Sem refresh.
- `signInWithGoogle(fd)`, `signInDev(fd)` (erro fora de dev), `signOutAction()`. `callbackUrl` deve começar com `/` e não com `//`, sem `` nem caracteres de controle (`safeCallbackUrl`).
- Edições: `createEdition`/`updateEdition(prev,fd)` (nova é draft; ativa se não houver outra), `activateEdition(id)` (dois UPDATEs: desativa outras, depois ativa e volta o status a draft; já ativa não muda; a UI pede confirmação e avisa), `deactivateEdition(id)` (deixa o site sem edição ativa; mantém os votos), `setVotingStatus(id,status)`, `deleteEdition(id)` (não pode a ativa).
- Categorias: `saveCategory(prev,fd)` (edição ativa; slug do nome, editável; conflito → fieldErrors.slug), `deleteCategory(id)`, `reorderCategories(ids)` (todos os ids da edição ativa, sem repetir; conjunto diferente → conflict "A lista mudou. Recarregue a página."; grava só o `sortOrder` alterado). A lista ordena por arraste (Pointer Events) ou teclado (↑/↓/Home/End).
- Jogos: `saveGame(prev,fd)` (`id?, name, description?, steamUrl?, categoryIds[] opcional (0 ou mais, todas da edição ativa), cover?`); com link Steam `imageUrl = steamHeaderUrl`; senão arquivo ≤4MB jpeg/png/webp/avif; senão mantém atual; senão erro. steamAppId duplicado → "Este jogo já está cadastrado". `deleteStoredImage` da antiga; `redirect("/admin/jogos")`. `deleteGame(id)`, `removeGameFromCategory(catId,gameId)`.
- Cadastro rápido: `lookupSteamGame(steamUrl)` → `ActionResult<{appId,name|null,coverUrl,duplicate}>` (duplicado não consulta a Steam; nome via `appdetails`, URL fixa com o appId, 5 s de limite, falha → null). `quickAddGame(prev,fd)` ignora `id` e `cover`, exige link Steam válido, mesmas regras de `saveGame`, sem redirect.
- Lista de jogos: busca por nome e filtro por categoria (ou sem categoria) no navegador.

- Identidade: `saveIdentity(prev,fd)` (`siteName, primaryColor, logo*`) e `resetIdentity()` (zera só o site e apaga o logotipo enviado), depois `refresh()`. A página mostra prévia ao vivo (computador/celular) da edição ativa, somente leitura; cor e banner da edição só se editam no diálogo de edição da Visão geral. Edições recebem `accentColor, bannerColor, banner*`; categorias, `color, image*, banner*` (com miniatura de prévia na aba Aparência).

## Lojas dos jogos (1.4.0)
- Tabela `game_links(id, gameId FK cascade, store, url https, externalId?, sortOrder, createdAt)` (migration 0010): Steam, GOG, Nintendo (EUA e Brasil), Google Play, App Store, Epic, itch.io, PlayStation, Xbox e "Outro link". `sortOrder 0` é o link principal (o ícone do card o abre). Único (store, externalId); links manuais não têm `externalId`. `games.coverStyle` (`wide`|`icon`, padrão `wide`): no `icon` a capa quadrada aparece sobre um fundo desfocado.
- A migration só acrescenta e copia os links Steam atuais. `games.steam_url` e `games.steam_app_id` continuam existindo e sendo gravadas, mas **toda leitura usa `game_links`**; serão removidas numa versão futura.
- Leitura opcional de nome e capa (só no botão Buscar do admin): Steam pela API da loja; GOG, Google Play e Nintendo (lojas dos EUA e do Brasil, `/store/products/`) pelas tags `og:title`/`og:image` da página; App Store pela API oficial iTunes Lookup. As demais lojas são só link manual. **Salvar um jogo nunca acessa a rede**; se a leitura falhar, o admin preenche nome, link e capa à mão.
- Limitações e riscos: a leitura das páginas pode quebrar se a loja mudar o site (o cadastro manual continua funcionando); outras páginas da Nintendo (fora de `/store/products/`) são só link manual; o mesmo jogo cadastrado por lojas diferentes gera só um aviso de nome parecido (a checagem por nome vale em qualquer cadastro, com confirmação antes de salvar, sem bloquear no servidor), porque juntar jogos não é suportado (apagar um jogo apaga os votos dele).
- Imagens: `images.unoptimized` está ativo, então `remotePatterns` em `next.config.ts` serve de documentação/preparação; a proteção real é a validação da capa ao gravar e `safeImageSrc` na leitura.

## Identidade visual
- Leitura: `getSiteSettings` (React `cache`, `await connection()`, padrão se falhar) no layout, sempre em `<Suspense>`; título da aba em `generateMetadata`. O formulário usa `getStoredSiteSettings` (falha aparece como erro, para não salvar padrão por cima). Sem `use cache`.
- Cores: `^#[0-9a-fA-F]{6}$`, gravadas em minúsculas e conferidas de novo na leitura. A primária vira um `<style>` (`--primary`, `--primary-foreground`, `--ring`, `--chart-1`, `--sidebar-*`); o texto sobre ela é #111111 ou #ffffff, o de maior contraste. Aviso não bloqueante se o contraste com #1b1b1b for < 4,5.
- Edição: a cor pinta título, etiqueta e enfeites rosa do topo (contorno e texto derivados). O fundo do topo usa `bannerColor` (padrão fixo `DEFAULT_PRIMARY_COLOR`, independente da cor primária do site; sem edição, a primária). Com imagem, a cor salva é preservada e ignorada. Com banner, ele substitui fundo e enfeites.
- Categoria: a cor é a faixa externa; caixa e sombra derivadas, escurecidas até o texto branco ter contraste ≥ 7. A imagem substitui a arte na miniatura e o mosaico no carrossel; depois do voto a miniatura mostra a capa votada.
- Banner de fundo da categoria (adicional à miniatura): na faixa externa, atrás da caixa. Substitui os enfeites; a cor do bloco fica por baixo. Preso no topo com altura fixa de 360 px (a seção fechada mede ~296 px no desktop e ~275 a 335 px em 390 px), com degradê de 64 px até a cor; abrir a seção não amplia nem desloca. Recomendado 1920×360. Pasta `banners/`. Sem banner, nada muda.
- Opção "Repetir a imagem quando a categoria for expandida" (`bannerRepeat`, só com banner; sem banner grava false): blocos de 360 px com o mesmo enquadramento, do topo ao fim da seção, sem degradê. É um SVG com `<pattern>` e um único `<image href>` (um download, DOM constante, sem URL do usuário em CSS); o id do pattern vem de `useId`.
- Como o limite de 4 MB é do envio inteiro, o formulário em diálogo recusa arquivos que somados passem disso.
- Logotipo substitui o título no cabeçalho (40 px de altura); o nome fica no título da aba e no `alt`. Título: até 60 caracteres.
- Imagens: campos `<nome>Mode` (none|link|upload), `<nome>Url`, `<nome>File`. Link só https, até 500 caracteres, sem usuário/senha, e não pode apontar para o Vercel Blob; renderizado só em elemento de imagem. Upload confere os bytes (JPEG, PNG, WebP, AVIF; SVG não; ICO só no ícone do site, pasta `favicons`), até 4 MB.
- Arquivos: trocar ou excluir apaga o antigo (só os nossos); upload novo é apagado se o banco falhar; `deleteEdition` apaga o banner da edição e as imagens e banners das categorias.

## Política de privacidade
- `/privacidade`: título fixo; corpo = `privacySettings.body` ou o texto padrão (`DEFAULT_PRIVACY_TEXT`); bloco "Contato" automático no fim (mailto do e-mail salvo ou "fale com quem organiza a votação"). Leitura por `getPrivacySettings` em `<Suspense>`; se falhar (ex.: migration não aplicada), texto padrão sem e-mail.
- Texto simples: `## ` subtítulo, linhas `- ` lista, o resto parágrafo, linha em branco separa blocos. Renderizado só como texto do React (sem HTML nem markdown).
- `/admin/privacidade`: `savePrivacy(prev,fd)` (`contactEmail` opcional e validado, gravado em minúsculas; `body` até 10.000 caracteres; CRLF vira LF; e-mail vazio e texto vazio ou igual ao padrão gravam nulo) e `resetPrivacyText()` (zera só o texto). Sem a tabela, a página avisa que falta aplicar a migration (`getStoredPrivacySettings` devolve nulo; outras falhas são erro).

## Resultados e CSV
- categoryGames LEFT JOIN votes (jogos com 0 aparecem); % sobre total da categoria.
- `GET /api/admin/export`: não admin → 403. Colunas `Edição;Ano;Categoria;Jogo;Votos;Percentual` (`Ano` = ano da edição); BOM, `;`, CRLF, decimal com vírgula, proteger contra fórmulas (células começando com = + - @); `Cache-Control: no-store`; attachment `<slug-do-nome-da-edição>-<ano>-resultados.csv` (sem repetir o ano se o nome já termina com ele). Link com `<a>`, não `<Link>`.
- Prévia na Visão geral (com edição ativa): "Visualizar planilha" abre um diálogo com as mesmas linhas e o mesmo nome do arquivo (`buildResultsGroups` e `resultsFileName` em `src/lib/csv.ts`), o total de linhas e "Baixar CSV". Os valores aparecem como no dado, sem o apóstrofo contra fórmulas. Cabeçalho fixo; numeração de linha só visual; borda mais forte entre categorias; só a área da tabela rola. Abrir o diálogo chama `router.refresh()`. Rascunho e votação aberta mostram uma nota de prévia/parcial; encerrada não. Sem indicados, uma mensagem substitui a tabela.

## Modo cerimônia
- `/cerimonia`: fora de `/admin` (sem cabeçalhos; `HideOnAdmin` também a cobre), `requireAdmin` na página, `instant = false`, noindex. Só a edição ativa com status efetivo `closed`; senão redireciona para `/admin`. Independe da publicação dos resultados.
- `editions.ceremony_order jsonb` (migration 0011, nulo = ordem da página), lido só por `getCeremonyAsAdmin`. `saveCeremonyOrder(ids)`: subconjunto das categorias da edição ativa, um único UPDATE; não toca em `categories.sort_order`. Categorias fora da ordem salva vão para o começo.
- O navegador recebe só quem venceu (sem contagens) e os indicados na ordem da página. Categoria sem voto fica de fora. Regra de vencedor em `src/lib/winners.ts` (a mesma dos resultados); ordem, cenas e teclas em `src/lib/ceremony.ts`.
- Componentes em `src/components/ceremony/`. Sons por Web Audio (sem arquivos), disparados no clique ou tecla; confete e pulso em `globals.css`, desligados com `prefers-reduced-motion`.

### Revelação ao vivo
- `editions.live_reveal_ids jsonb` (migration 0012): nulo = sem revelação; `[]` = ao vivo sem nada revelado; a ordem é a de revelação. Vale só com a edição ativa encerrada e os resultados não públicos.
- Ações (`requireAdmin`): `startLiveReveal(stamp)` (grava `[]` sem apagar; recusa se houve interrupção depois do preparo), `revealLive(ids)` (união atômica num UPDATE, idempotente; não recomeça se o painel zerou) e `finishLiveReveal` (publica tudo e zera). O cliente (`use-live-reveal.ts`) enfileira as chamadas e sempre manda o acumulado.
- Interrompem a revelação (a lista vira um número, a marca da interrupção; `src/lib/live-reveal-sql.ts`): qualquer `setVotingStatus`, `saveResultsPublication` e `activateEdition`.
- Público: `getResultsForViewer` devolve `reason: "live"` com apenas os vencedores das reveladas (`src/lib/live-reveal.ts`), sem contagens. `/resultados` faz `router.refresh()` com a aba visível: a cada 5 s ao vivo; a cada 15 s, por até 1 h desde a última volta à aba, com a votação encerrada e os resultados ocultos ou agendados. A home e o cabeçalho não se atualizam.
- A coluna é lida em consultas à parte e sua falta é tolerada: sem a migration o site abre, mas as ações de status, publicação e ativação, a criação de edição e a revelação ao vivo falham.

## Contrato UI ↔ dados (`src/lib/types.ts`)
```ts
export type VotingStatus = "draft" | "open" | "closed";
export type NomineeDTO = { id: number; name: string; imageUrl: string; steamUrl: string | null; description: string | null };
export type CategoryDTO = { id: number; slug: string; name: string; description: string | null; color: string | null; imageUrl: string | null; bannerUrl: string | null; bannerRepeat: boolean; nominees: NomineeDTO[] };
export type EditionDTO = { id: number; name: string; year: number; votingStatus: VotingStatus; accentColor: string | null; bannerColor: string | null; bannerUrl: string | null };
export type SiteSettingsDTO = { siteName: string; primaryColor: string | null; logoUrl: string | null; faviconUrl: string | null };
export type CatalogDTO = { edition: EditionDTO; categories: CategoryDTO[] } | null;
export type ViewerDTO = { signedIn: false } | { signedIn: true; name: string | null; image: string | null; isAdmin: boolean; votes: Record<number, number> };
export type ResultRowDTO = { gameId: number; name: string; imageUrl: string; votes: number; percent: number; isWinner: boolean };
export type CategoryResultDTO = { categoryId: number; name: string; totalVotes: number; rows: ResultRowDTO[] };
```
`components/awards/` (não importam db nem actions; só AwardsPage chama castVote e removeVote):
- `AwardsPage` (client, único com estado): `{catalog, viewer}`; query, expanded, votes (`useOptimistic`+`useTransition`); `#slug` na URL. Sem edição ativa (catalog null): `Hero` com o nome do site (`siteName`) e o selo "Em breve" + `ComingSoon` ("A próxima edição está sendo preparada. Volte em breve para votar."). Rascunho: `AwardsHero` + `ComingSoon` ("A votação ainda não começou.").
- `ComingSoon` (`coming-soon.tsx`): aviso na caixa dourada (`NoticeBox`) e "Como vai funcionar", três passos em cartões numerados (Entre com o Google, Vote nas categorias, Veja o resultado) com as três primeiras cores da paleta; a grade empilha no celular.
- `AwardsHero` (sobre `Hero`, `HeroFrame` e `HeroTitle`, reaproveitados sem edição e em /entrar): nome/ano/status, "Você votou em X de Y categorias" (com " · N pulada(s)" quando houver), aviso de encerrada com link /resultados.
- `CategoryCarousel` (Embla): nome sobre mosaico das capas; clique expande e rola até a seção. Categoria votada: borda na cor primária e etiqueta "✓ Votado"; pulada: borda tracejada cinza, imagem em preto e branco e etiqueta "Pulada" (as etiquetas fazem parte do nome acessível do botão).
- `NomineeSearch`: filtra por jogo e categoria, sem acento/caixa; com busca, abre só seções com resultado.
- `CategorySection`: expansível. Thumb com um filtro escuro na imagem inteira (clareia no hover/foco) e o botão de expandir/recolher sempre na base (`.awards-thumb-button`: escuro, texto e borda na cor primária, sombra sólida; no hover e no foco por teclado inverte as cores): `CategoryArt` (SVG próprio, função pura de id+slug, sem `<defs>`) ou, com voto, a capa do jogo escolhido. No carrossel a arte só aparece em categoria sem jogos. Com voto e votação `open`, a linha "Seu voto: {jogo}" tem o botão-texto "Remover voto" (desabilitado enquanto grava); ao usá-lo, o foco vai para o título da categoria.
- `NomineeCarousel` (Embla, `nominee-carousel.tsx`): os indicados da seção aberta ficam numa única fileira horizontal: ~1 cartão no celular, 2 no tablet e 3 no computador, com um pedaço do próximo quando há mais. Se todos cabem, ficam centralizados e sem setas. Com mais de um indicado, mostra a contagem ("11 indicados") e as setas "Indicados anteriores"/"Próximos indicados" acima dos cartões. Ao abrir, começa no jogo votado; votar ou retirar o voto não move o carrossel; quando a busca muda a lista, ele recomeça (no jogo votado, se estiver nela). Tab até um cartão fora da vista o traz à tela; com `prefers-reduced-motion`, as setas trocam sem animação.
- `NomineeList` (dentro da categoria aberta): com 6 ou mais indicados, campo "Buscar jogo nesta categoria" (sem acento/caixa), na mesma linha da contagem e das setas quando a largura permite; sem resultado, "Nenhum jogo encontrado.". A busca é limpa ao recolher a categoria.
- "Pular categoria" (só no rodapé da seção aberta): fecha a atual, abre a próxima visível (respeita a busca), atualiza o `#slug`, rola até ela e foca o título; nunca grava voto (só a marca local de pulada). Na última, "Pular e fechar" só fecha e limpa o `#slug`. Se a pessoa já votou na categoria, os rótulos são "Próximo" e, na última, "Fechar".
- Categoria pulada: "Pular categoria"/"Pular e fechar" numa categoria sem voto marca a categoria; votar (ou remover um voto) apaga a marca. Só vale com a votação `open`. No bloco: selo cinza "Pulada" no lugar de "Falta votar", a linha "Você pulou esta categoria. Dá para votar até o encerramento." e miniatura com borda tracejada cinza; com o bloco fechado, imagem em preto e branco e filtro mais escuro. A marca fica só no navegador (`localStorage`, chave `awards:skipped:<editionId>`, lista de ids; nada no banco): lida com `useSyncExternalStore` (`use-skipped.ts`) para não divergir na hidratação, tolera armazenamento indisponível ou JSON inválido e ignora ids que não existem mais. Lógica em `src/lib/skipped.ts`.
- `GameCard`: capa 460×215, "Votar"/"Seu voto"/"Votação encerrada"; com link da Steam, um ícone de link externo à direita do título ("Ver na Steam", em nova aba). Com voto e votação `open`, o botão "Seu voto" retira o voto; no hover ou no foco por teclado vira "Remover voto" (logo após votar, só depois que o ponteiro ou o foco sair uma vez).
- Voto retirado: toast "Voto removido." com "Desfazer" (8 s), que vota de novo no mesmo jogo; um voto novo na categoria fecha esse aviso.
- `AwardsSkeleton`: fallback.
- Links públicos para /resultados (cabeçalho, em `<Suspense>`, e aviso da home) só com a edição ativa `closed`, inclusive para admin; a parcial é acessada por "Ver resultados" no /admin. A regra de acesso da página não muda.
- Votar deslogado → `/entrar?callbackUrl=/%23<slug>`. `voting_closed` → toast + `router.refresh()`.
- Referência visual: https://store.steampowered.com/steamawards/nominations/2026 (só categorias/indicados, carrossel, busca). Fora: header de navegação da Steam e tudo a partir de "CUMPRA AS SEGUINTES TAREFAS". Sem logos/marcas da Steam; fonte Google parecida.

## Variáveis de ambiente
`AUTH_SECRET`, `DATABASE_URL` (pooled; opcional local), `PGLITE_DATA_DIR`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ADMIN_EMAILS`, `AUTH_DEV_LOGIN` (só local), `AUTH_TRUST_HOST` (só `next start` local), `BLOB_STORE_ID` ou `BLOB_READ_WRITE_TOKEN`. Na Vercel, `vercel-build` roda `scripts/vercel-migrate.mjs` (só com `VERCEL_ENV=production`, em uma transação) antes do `next build`; localmente, `npm run db:migrate`. PGlite é um processo só: parar o `next dev` antes de migrate/seed.

## Etapas
0 Fundação (pacotes, config, env, types, mock; typecheck/lint/build limpos) → 1 Banco+seed → 2 Auth → 3a Visual (com mock) → 3b Home real → 4 Voto → 5 Admin → 6 Resultados+CSV → 7 Testes (vitest: steam, csv, slug; roteiro Playwright com login de dev) → 8 Guia de deploy (hoje em docs/GUIA-PUBLICAR.md).
