import "./load-env";
import { closeDb, getDb } from "../src/db";
import { categories, categoryGames, editions, gameLinks, games } from "../src/db/schema";
import { mockCatalog } from "../src/lib/mock-catalog";
import { parseSteamAppId } from "../src/lib/steam";

async function seed() {
  const db = await getDb();

  const existing = await db.select({ id: editions.id }).from(editions).limit(1);
  if (existing.length > 0) {
    console.log("O banco já tem edições; seed ignorado.");
    return;
  }

  const [edition] = await db
    .insert(editions)
    .values({
      name: mockCatalog.edition.name,
      year: mockCatalog.edition.year,
      votingStatus: mockCatalog.edition.votingStatus,
      isActive: true,
    })
    .returning({ id: editions.id });

  // Um jogo pode estar em várias categorias: insere uma vez e reaproveita o id.
  const gameIds = new Map<number, number>();

  for (const [categoryIndex, category] of mockCatalog.categories.entries()) {
    const [{ id: categoryId }] = await db
      .insert(categories)
      .values({
        editionId: edition.id,
        slug: category.slug,
        name: category.name,
        description: category.description,
        sortOrder: categoryIndex,
      })
      .returning({ id: categories.id });

    for (const [nomineeIndex, nominee] of category.nominees.entries()) {
      let gameId = gameIds.get(nominee.id);
      if (gameId === undefined) {
        const steamUrl = nominee.link?.store === "steam" ? nominee.link.url : null;
        const appId = steamUrl ? parseSteamAppId(steamUrl) : null;
        const [game] = await db
          .insert(games)
          .values({
            name: nominee.name,
            description: nominee.description,
            imageUrl: nominee.imageUrl,
            coverStyle: nominee.coverStyle,
            steamUrl: steamUrl,
            steamAppId: appId,
          })
          .returning({ id: games.id });
        // Link Steam como principal (as colunas antigas steam_* seguem preenchidas).
        if (appId !== null) {
          await db.insert(gameLinks).values({
            gameId: game.id,
            store: "steam",
            url: `https://store.steampowered.com/app/${appId}/`,
            externalId: String(appId),
            sortOrder: 0,
          });
        }
        gameId = game.id;
        gameIds.set(nominee.id, gameId);
      }
      await db.insert(categoryGames).values({ categoryId, gameId, sortOrder: nomineeIndex });
    }
  }

  console.log(
    `Seed concluído: 1 edição, ${mockCatalog.categories.length} categorias, ${gameIds.size} jogos.`,
  );
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDb);
