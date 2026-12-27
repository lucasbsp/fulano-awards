import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { categories, categoryGames, editions, games, users, votes } from "@/db/schema";
import {
  getActiveEdition,
  getCeremonyAsAdmin,
  getLiveRevealAsAdmin,
  getResultsForViewer,
  isLiveRevealActive,
} from "@/lib/queries";
import { createTestDb } from "@/test/db";
import { finishLiveReveal, revealLive, startLiveReveal } from "./ceremony";
import { activateEdition, saveResultsPublication, setVotingStatus } from "./editions";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), refresh: vi.fn() }));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("server-only", () => ({}));

let db: Db;
let editionId = 0;
let otherCategoryId = 0;
/** Voto único, empate e sem voto. */
let ids: number[] = [];

beforeAll(async () => {
  db = await createTestDb();
  await db.insert(users).values(["u1", "u2", "u3"].map((id) => ({ id, email: `${id}@example.com` })));
  const [edition, other] = await db
    .insert(editions)
    .values([
      { name: "Teste", year: 2026, isActive: true },
      { name: "Antiga", year: 2025 },
    ])
    .returning({ id: editions.id });
  editionId = edition.id;
  const [outside] = await db
    .insert(categories)
    .values({ editionId: other.id, slug: "fora", name: "Fora" })
    .returning({ id: categories.id });
  otherCategoryId = outside.id;
  const rows = await db
    .insert(categories)
    .values(["um", "empate", "vazia"].map((slug, sortOrder) => ({ editionId, slug, name: slug, sortOrder })))
    .returning({ id: categories.id });
  ids = rows.map((row) => row.id);
  const [a, b, c] = await db
    .insert(games)
    .values(["Ganhador", "Perdedor", "Empatado"].map((name) => ({ name, imageUrl: `https://example.com/${name}.png` })))
    .returning({ id: games.id });
  await db
    .insert(categoryGames)
    .values(ids.flatMap((categoryId) => [a, b, c].map((game) => ({ categoryId, gameId: game.id }))));
  const vote = (userId: string, categoryId: number, gameId: number) => ({ userId, categoryId, gameId });
  await db.insert(votes).values([
    vote("u1", ids[0], a.id),
    vote("u2", ids[0], a.id),
    vote("u3", ids[0], b.id),
    vote("u1", ids[1], a.id),
    vote("u2", ids[1], c.id),
  ]);
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.clearAllMocks();
  await set({
    votingStatus: "closed",
    isActive: true,
    closesAt: null,
    hideResults: true,
    resultsAt: null,
    liveRevealIds: null,
  });
});

function set(values: Partial<typeof editions.$inferInsert>) {
  return db.update(editions).set(values).where(eq(editions.id, editionId));
}

async function stored() {
  const [row] = await db
    .select({
      live: editions.liveRevealIds,
      hide: editions.hideResults,
      resultsAt: editions.resultsAt,
    })
    .from(editions)
    .where(eq(editions.id, editionId));
  return row;
}

/** O que um visitante recebe em /resultados. */
async function visitor() {
  const result = await getResultsForViewer(false);
  if (!result?.locked || result.reason !== "live") throw new Error("não está ao vivo");
  return result.live;
}

describe("o que o público recebe", () => {
  it("sem revelação ao vivo, nada", async () => {
    expect(await getResultsForViewer(false)).toMatchObject({ locked: true, reason: "hidden" });
    expect(await getResultsForViewer(false)).not.toHaveProperty("live");
    expect(await isLiveRevealActive(await getActiveEdition())).toBe(false);
  });

  it("ao vivo sem nada revelado: nenhum jogo", async () => {
    await startLiveReveal(null);
    expect(await visitor()).toEqual({ categories: [], total: 2 });
    expect(await isLiveRevealActive(await getActiveEdition())).toBe(true);
  });

  it("só vencedores das reveladas, sem contagem nem perdedores", async () => {
    await set({ liveRevealIds: [ids[0]] });
    const live = await visitor();
    expect(live.categories).toEqual([
      {
        categoryId: ids[0],
        name: "um",
        winners: [
          { gameId: expect.any(Number), name: "Ganhador", imageUrl: "https://example.com/Ganhador.png", coverStyle: "wide" },
        ],
      },
    ]);
    const payload = JSON.stringify(await getResultsForViewer(false));
    for (const secret of ["Perdedor", "Empatado", "empate", "vazia", "votes", "percent", "totalVotes"]) {
      expect(payload).not.toContain(secret);
    }
  });

  it("a última revelada vem primeiro, com todos os empatados", async () => {
    await set({ liveRevealIds: [ids[0], ids[1], ids[2]] });
    const live = await visitor();
    expect(live.categories.map((category) => category.name)).toEqual(["empate", "um"]);
    expect(live.categories[0].winners.map((winner) => winner.name)).toEqual(["Empatado", "Ganhador"]);
  });

  it("o admin continua com a prévia completa", async () => {
    await set({ liveRevealIds: [] });
    const result = await getResultsForViewer(true);
    expect(result?.locked).toBe(false);
    expect(await getLiveRevealAsAdmin()).toEqual({ revealed: 0, total: 2 });
    expect((await getCeremonyAsAdmin())?.liveRevealed).toBe(0);
  });

  it("publicada ou não encerrada, a revelação não vale", async () => {
    await set({ liveRevealIds: [ids[0]], hideResults: false });
    expect(await getResultsForViewer(false)).toMatchObject({ locked: false });
    expect(await isLiveRevealActive(await getActiveEdition())).toBe(false);
    await set({ hideResults: true, votingStatus: "open" });
    expect(await getResultsForViewer(false)).toMatchObject({ reason: "not-closed" });
  });
});

describe("ações da revelação ao vivo", () => {
  it("começar não apaga o que já saiu", async () => {
    await startLiveReveal(null);
    expect((await stored()).live).toEqual([]);
    await set({ liveRevealIds: [ids[1]] });
    expect(await startLiveReveal(null)).toEqual({ ok: true, data: null });
    expect((await stored()).live).toEqual([ids[1]]);
  });

  it("une preservando a ordem, sem repetir e sem categoria de fora", async () => {
    await startLiveReveal(null);
    await revealLive([ids[1]]);
    await revealLive([ids[0], ids[1], otherCategoryId]);
    await revealLive([ids[1]]);
    await revealLive([]);
    expect((await stored()).live).toEqual([ids[1], ids[0]]);
  });

  it("chamadas ao mesmo tempo não se sobrescrevem", async () => {
    await startLiveReveal(null);
    await Promise.all([revealLive([ids[0]]), revealLive([ids[1]])]);
    expect([(await stored()).live].flat().toSorted()).toEqual([ids[0], ids[1]].toSorted());
  });

  it("terminar publica tudo e pode repetir", async () => {
    await set({ liveRevealIds: [ids[0]], resultsAt: new Date(Date.now() + 60_000) });
    expect(await finishLiveReveal()).toEqual({ ok: true, data: null });
    expect(await stored()).toEqual({ live: null, hide: false, resultsAt: null });
    expect(await finishLiveReveal()).toEqual({ ok: true, data: null });
    expect(await revealLive([ids[0]])).toEqual({ ok: true, data: null });
    expect((await stored()).live).toBeNull();
  });

  it("ocultada no painel, a apresentação não publica nem recomeça", async () => {
    expect(await revealLive([ids[0]])).toMatchObject({ error: "conflict" });
    expect(await finishLiveReveal()).toMatchObject({ error: "conflict" });
    expect(await stored()).toEqual({ live: null, hide: true, resultsAt: null });
  });

  it("recusa votação não encerrada ou edição inativa", async () => {
    for (const values of [{ votingStatus: "open" as const }, { isActive: false }]) {
      await set({ votingStatus: "closed", isActive: true, liveRevealIds: [], ...values });
      for (const result of [await startLiveReveal(null), await revealLive([ids[0]]), await finishLiveReveal()]) {
        expect(result).toMatchObject({ error: "conflict" });
      }
      expect(await stored()).toMatchObject({ live: [], hide: true });
    }
  });

  it("não grava sem permissão", async () => {
    for (const action of [() => startLiveReveal(null), () => revealLive([ids[0]]), finishLiveReveal]) {
      mocks.requireAdmin.mockRejectedValueOnce(new Error("NEXT_NOT_FOUND"));
      await expect(action()).rejects.toThrow("NEXT_NOT_FOUND");
    }
    expect((await stored()).live).toBeNull();
  });
});

describe("o que encerra a revelação", () => {
  const cases: [string, () => Promise<unknown>][] = [
    ["reabrir", () => setVotingStatus(editionId, "open")],
    ["voltar a rascunho", () => setVotingStatus(editionId, "draft")],
    ["publicar", () => saveResultsPublication(editionId, "publish")],
    ["ocultar", () => saveResultsPublication(editionId, "hidden")],
    ["agendar", () => saveResultsPublication(editionId, "schedule", "2099-01-01T20:00")],
    [
      "ativar de novo",
      async () => {
        await set({ isActive: false });
        return activateEdition(editionId);
      },
    ],
  ];

  it.each(cases)("%s", async (_name, act) => {
    await set({ liveRevealIds: [ids[0]] });
    expect(await act()).toMatchObject({ ok: true });
    expect((await stored()).live).toEqual(expect.any(Number));
    expect(await isLiveRevealActive(await getActiveEdition())).toBe(false);
    await revealLive([ids[0]]);
    expect((await stored()).live).toEqual(expect.any(Number));
  });
});

describe("depois de uma interrupção", () => {
  it("a apresentação que não a viu não religa; um preparo novo, sim", async () => {
    await startLiveReveal(null);
    await saveResultsPublication(editionId, "hidden");
    // Nova tentativa de quem começou antes (ex.: a resposta do começo se perdeu).
    expect(await startLiveReveal(null)).toMatchObject({ error: "conflict" });
    expect(await getResultsForViewer(false)).toMatchObject({ reason: "hidden" });

    const stamp = (await getCeremonyAsAdmin())!.liveStamp;
    expect(stamp).toEqual(expect.any(Number));
    expect(await startLiveReveal(stamp)).toEqual({ ok: true, data: null });
    expect((await stored()).live).toEqual([]);
  });
});

// Por último: tira a coluna do banco.
describe("banco sem a migration", () => {
  it("o público continua abrindo /resultados", async () => {
    await db.execute(sql`alter table editions drop column live_reveal_ids`);
    expect(await getResultsForViewer(false)).toMatchObject({ locked: true, reason: "hidden" });
    expect(await isLiveRevealActive(await getActiveEdition())).toBe(false);
  });
});
