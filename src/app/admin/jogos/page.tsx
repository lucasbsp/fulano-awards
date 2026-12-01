import { PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GamesTable } from "@/components/admin/games-table";
import { PageHeader } from "@/components/admin/page-header";
import { QuickAddGame } from "@/components/admin/quick-add-game";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/dal";
import { listCategories, listGames } from "@/lib/queries";

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;
export const metadata: Metadata = { title: "Jogos" };

export default function GamesPage() {
  return (
    <>
      <PageHeader title="Jogos">
        <Link href="/admin/jogos/novo" className={buttonVariants({ size: "xl" })}>
          <PlusIcon aria-hidden />
          Novo jogo
        </Link>
      </PageHeader>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <GameList />
      </Suspense>
    </>
  );
}

async function GameList() {
  await requireAdmin("/admin/jogos");
  const [games, categories] = await Promise.all([listGames(), listCategories()]);
  const options = categories.map(({ id, name }) => ({ id, name }));

  return (
    <>
      <QuickAddGame categories={options} />
      <GamesTable games={games} options={options} />
    </>
  );
}
