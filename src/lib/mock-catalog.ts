// Dados fictícios para a etapa visual. O seed (scripts/seed.ts) usa os mesmos dados.
// Imports relativos: este arquivo também roda fora do Next.
import { DEFAULT_SITE_NAME } from "./site";
import { steamHeaderUrl } from "./steam";
import type { CatalogDTO, NomineeDTO, ViewerDTO } from "./types";

function nominee(id: number, appId: number, name: string, description: string): NomineeDTO {
  return {
    id,
    name,
    description,
    imageUrl: steamHeaderUrl(appId),
    coverStyle: "wide",
    link: { url: `https://store.steampowered.com/app/${appId}/`, store: "steam" },
  };
}

const eldenRing = nominee(1, 1245620, "Elden Ring", "RPG de ação em um vasto mundo aberto.");
const baldursGate3 = nominee(2, 1086940, "Baldur's Gate 3", "RPG tático baseado em D&D.");
const hades = nominee(3, 1145360, "Hades", "Roguelike de ação pelo submundo grego.");
const hollowKnight = nominee(4, 367520, "Hollow Knight", "Metroidvania em um reino de insetos.");
const stardewValley = nominee(5, 413150, "Stardew Valley", "Vida no campo, plantio e amizades.");
const celeste = nominee(6, 504230, "Celeste", "Plataforma de precisão sobre superar a si mesmo.");
const portal2 = nominee(7, 620, "Portal 2", "Quebra-cabeças com portais, solo ou em dupla.");
const witcher3 = nominee(8, 292030, "The Witcher 3: Wild Hunt", "A caçada de Geralt de Rívia.");
const cyberpunk = nominee(9, 1091500, "Cyberpunk 2077", "RPG de ação em Night City.");
const deepRock = nominee(10, 548430, "Deep Rock Galactic", "Anões mineradores contra insetos.");
const itTakesTwo = nominee(11, 1426210, "It Takes Two", "Aventura de plataforma feita para dois.");
const vampireSurvivors = nominee(12, 1794680, "Vampire Survivors", "Sobreviva a hordas enormes.");

export const mockCatalog = {
  edition: {
    id: 1,
    name: DEFAULT_SITE_NAME,
    year: 2026,
    votingStatus: "open",
    opensAt: null,
    closesAt: null,
    hideResults: false,
    resultsAt: null,
    resultsPublic: false,
    countdownMode: "banner",
    serverNow: "2026-01-01T00:00:00.000Z",
    accentColor: null,
    bannerColor: null,
    bannerUrl: null,
  },
  categories: [
    {
      id: 1,
      slug: "jogo-do-ano",
      name: "Jogo do Ano",
      description: "O melhor de todos.",
      color: null,
      imageUrl: null,
      bannerUrl: null,
      bannerRepeat: false,
      nominees: [eldenRing, baldursGate3, witcher3, cyberpunk],
    },
    {
      id: 2,
      slug: "melhor-indie",
      name: "Melhor Indie",
      description: "Pequenos estúdios, grandes jogos.",
      color: null,
      imageUrl: null,
      bannerUrl: null,
      bannerRepeat: false,
      nominees: [hades, hollowKnight, stardewValley, celeste, vampireSurvivors],
    },
    {
      id: 3,
      slug: "melhor-cooperativo",
      name: "Melhor Cooperativo",
      description: "Para jogar junto.",
      color: null,
      imageUrl: null,
      bannerUrl: null,
      bannerRepeat: false,
      nominees: [portal2, itTakesTwo, deepRock, stardewValley],
    },
    {
      id: 4,
      slug: "melhor-narrativa",
      name: "Melhor Narrativa",
      description: "A história que não sai da cabeça.",
      color: null,
      imageUrl: null,
      bannerUrl: null,
      bannerRepeat: false,
      nominees: [baldursGate3, witcher3, cyberpunk, celeste],
    },
    {
      id: 5,
      slug: "melhor-trilha-sonora",
      name: "Melhor Trilha Sonora",
      description: null,
      color: null,
      imageUrl: null,
      bannerUrl: null,
      bannerRepeat: false,
      nominees: [hades, hollowKnight, celeste, eldenRing],
    },
  ],
} satisfies CatalogDTO;

export const mockViewerSignedOut: ViewerDTO = { signedIn: false };

export const mockViewer: ViewerDTO = {
  signedIn: true,
  name: "Pessoa de Teste",
  image: null,
  isAdmin: false,
  votes: { 1: baldursGate3.id, 2: hades.id },
};
