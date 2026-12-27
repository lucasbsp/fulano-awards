"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { castVote, removeVote } from "@/actions/vote";
import { AboutIntro } from "@/components/about/about-intro";
import { AwardsHero, AwardsNotice, Hero } from "@/components/awards/awards-hero";
import { Countdown } from "@/components/awards/countdown";
import { CategoryCarousel } from "@/components/awards/category-carousel";
import { CategorySection } from "@/components/awards/category-section";
import { ComingSoon } from "@/components/awards/coming-soon";
import { NomineeSearch } from "@/components/awards/nominee-search";
import { useSkipped } from "@/components/awards/use-skipped";
import { filterCategories, normalizeText } from "@/lib/search";
import { activeSkipped } from "@/lib/skipped";
import type { AboutSettingsDTO, CatalogDTO, CategoryDTO, ViewerDTO } from "@/lib/types";

type Votes = Record<number, number>;
/** `gameId` nulo retira o voto. */
type VoteChange = { categoryId: number; gameId: number | null };

function votesOf(viewer: ViewerDTO): Votes {
  return viewer.signedIn ? viewer.votes : {};
}

function withVote(votes: Votes, { categoryId, gameId }: VoteChange): Votes {
  if (gameId !== null) return { ...votes, [categoryId]: gameId };
  const next = { ...votes };
  delete next[categoryId];
  return next;
}

function withMember(set: ReadonlySet<number>, id: number, member: boolean): Set<number> {
  const next = new Set(set);
  if (member) next.add(id);
  else next.delete(id);
  return next;
}

/** Troca o #slug da URL sem criar entrada no histórico. */
function setHash(slug: string | null) {
  const { pathname, search } = window.location;
  window.history.replaceState(null, "", slug ? `#${slug}` : `${pathname}${search}`);
}

function scrollToCategory(category: CategoryDTO, { focusTitle = false } = {}) {
  // Espera o React desenhar a seção expandida antes de rolar.
  requestAnimationFrame(() => {
    // preventScroll: quem rola é o scrollIntoView abaixo.
    if (focusTitle) {
      document.getElementById(`titulo-${category.id}`)?.focus({ preventScroll: true });
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById(category.slug)
      ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  });
}

function countLabel(total: number): string {
  if (total === 0) return "Nenhum jogo ou categoria encontrado.";
  return total === 1 ? "1 categoria encontrada." : `${total} categorias encontradas.`;
}

function Message({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-24 text-center text-xl text-primary">{children}</p>;
}

type Props = {
  catalog: CatalogDTO;
  viewer: ViewerDTO;
  siteName: string;
  about: AboutSettingsDTO | null;
  live: boolean;
};

export function AwardsPage({ catalog, viewer, siteName, about, live }: Props) {
  const router = useRouter();
  const categories = catalog?.categories ?? [];

  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  // Durante a busca as seções começam abertas; aqui ficam as que a pessoa fechou.
  const [closedInSearch, setClosedInSearch] = useState<ReadonlySet<number>>(new Set());

  // castVote e removeVote não revalidam a página: os votos confirmados ficam aqui até o
  // servidor mandar um `viewer` novo.
  const [saved, setSaved] = useState(() => ({ viewer, votes: votesOf(viewer) }));
  if (saved.viewer !== viewer) setSaved({ viewer, votes: votesOf(viewer) });
  const [votes, addOptimisticVote] = useOptimistic(saved.votes, withVote);
  const [busy, startTransition] = useTransition();
  // Aviso com "Desfazer" de cada categoria: um voto novo o torna obsoleto.
  const undoToasts = useRef(new Map<number, string | number>());
  // Categorias puladas: só neste navegador.
  const [marked, markSkipped] = useSkipped(catalog?.edition.id);
  const skipped = activeSkipped(marked, categories, votes, catalog?.edition.votingStatus);

  const searching = normalizeText(query) !== "";
  const visible = filterCategories(categories, query);
  const isOpen = (id: number) => (searching ? !closedInSearch.has(id) : expanded.has(id));

  const setOpen = (id: number, open: boolean) => {
    if (searching) setClosedInSearch((set) => withMember(set, id, !open));
    else setExpanded((set) => withMember(set, id, open));
  };

  const toggle = (category: CategoryDTO) => {
    const wasOpen = isOpen(category.id);
    setOpen(category.id, !wasOpen);

    if (!wasOpen) setHash(category.slug);
    else if (window.location.hash === `#${category.slug}`) setHash(null);
  };

  const openCategory = (category: CategoryDTO) => {
    if (!isOpen(category.id)) toggle(category);
    else setHash(category.slug);
    scrollToCategory(category);
  };

  // Pular não é votar: fecha esta e leva à próxima visível. Na última, só fecha.
  const skip = (category: CategoryDTO, next: CategoryDTO | undefined) => {
    if (catalog?.edition.votingStatus === "open" && votes[category.id] === undefined) {
      markSkipped(category.id, true);
    }
    setOpen(category.id, false);
    if (next) setOpen(next.id, true);
    setHash(next?.slug ?? null);
    scrollToCategory(next ?? category, { focusTitle: true });
  };

  // Abre a categoria do #slug (link direto ou volta do login).
  const openFromHash = useEffectEvent(() => {
    const category = categories.find((item) => `#${item.slug}` === window.location.hash);
    if (category) openCategory(category);
  });

  useEffect(() => {
    const onHashChange = () => openFromHash();
    const frame = requestAnimationFrame(onHashChange);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  if (!catalog) {
    return (
      <>
        <Hero neutral title={siteName} label="Em breve" />
        <AboutIntro about={about} />
        <ComingSoon notice="A próxima edição está sendo preparada. Volte em breve para votar." />
      </>
    );
  }

  const { edition } = catalog;
  if (edition.votingStatus === "draft") {
    return (
      <>
        <AwardsHero edition={edition} />
        <AboutIntro about={about} />
        <ComingSoon notice="A votação ainda não começou.">
          <Countdown edition={edition} slot="box" />
        </ComingSoon>
      </>
    );
  }

  const signInUrlOf = (category: CategoryDTO) => `/entrar?callbackUrl=/%23${category.slug}`;

  // Mostra a mudança na hora e só a confirma se o servidor aceitar.
  const saveVote = (
    category: CategoryDTO,
    change: VoteChange,
    send: () => ReturnType<typeof castVote>,
    onSaved: () => void,
    failure: string,
  ) => {
    startTransition(async () => {
      addOptimisticVote(change);
      try {
        const result = await send();
        if (result.ok) {
          startTransition(() => {
            setSaved((state) => ({ ...state, votes: withVote(state.votes, change) }));
          });
          onSaved();
        } else if (result.error === "unauthenticated") {
          router.push(signInUrlOf(category));
        } else {
          toast.error(result.message);
          // O status ou os indicados mudaram: busca a página de novo.
          router.refresh();
        }
      } catch {
        toast.error(failure);
      }
    });
  };

  const vote = (category: CategoryDTO, gameId: number) => {
    if (!viewer.signedIn) {
      router.push(signInUrlOf(category));
      return;
    }

    const categoryId = category.id;
    const undoToast = undoToasts.current.get(categoryId);
    if (undoToast !== undefined) {
      toast.dismiss(undoToast);
      undoToasts.current.delete(categoryId);
    }
    saveVote(
      category,
      { categoryId, gameId },
      () => castVote({ categoryId, gameId }),
      () => {
        markSkipped(categoryId, false);
        toast.success("Voto registrado.");
      },
      "Não foi possível registrar o voto. Tente novamente.",
    );
  };

  const unvote = (category: CategoryDTO) => {
    const categoryId = category.id;
    const gameId = votes[categoryId];
    if (gameId === undefined) return;
    // Uma marca antiga (voto dado em outro aparelho) não pode voltar com a remoção.
    markSkipped(categoryId, false);

    saveVote(
      category,
      { categoryId, gameId: null },
      () => removeVote({ categoryId }),
      () => {
        const id = toast.success("Voto removido.", {
          duration: 8000,
          action: { label: "Desfazer", onClick: () => vote(category, gameId) },
        });
        undoToasts.current.set(categoryId, id);
      },
      "Não foi possível remover o voto. Tente novamente.",
    );
  };

  const voted = new Set(
    categories.filter((category) => votes[category.id] !== undefined).map(({ id }) => id),
  );

  return (
    <>
      <AwardsHero edition={edition} />
      <AboutIntro about={about} />
      <AwardsNotice
        live={live}
        edition={edition}
        status={edition.votingStatus}
        signedIn={viewer.signedIn}
        voted={voted.size}
        skipped={skipped.size}
        total={categories.length}
      />

      {categories.length === 0 ? (
        <Message>Nenhuma categoria cadastrada.</Message>
      ) : (
        <>
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-6">
            <NomineeSearch
              value={query}
              onChange={(value) => {
                setQuery(value);
                setClosedInSearch(new Set());
              }}
              status={searching ? countLabel(visible.length) : ""}
            />
            {visible.length > 0 && (
              <CategoryCarousel
                categories={visible}
                voted={voted}
                skipped={skipped}
                onSelect={openCategory}
              />
            )}
          </div>

          {visible.map((category, position) => {
            const next = visible[position + 1];
            // O voto é procurado na lista completa: a busca pode ter escondido o jogo.
            const index = categories.findIndex((item) => item.id === category.id);
            return (
              <CategorySection
                key={category.id}
                category={category}
                tone={index}
                open={isOpen(category.id)}
                status={edition.votingStatus}
                votedGame={categories[index].nominees.find((game) => game.id === votes[category.id])}
                skipped={skipped.has(category.id)}
                busy={busy}
                onToggle={() => toggle(category)}
                last={!next}
                onSkip={() => skip(category, next)}
                onVote={(gameId) => vote(category, gameId)}
                onRemoveVote={() => unvote(category)}
              />
            );
          })}
        </>
      )}
    </>
  );
}
