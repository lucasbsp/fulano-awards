import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GameEditor } from "@/components/admin/game-editor";
import { PageHeader } from "@/components/admin/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/dal";

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;
export const metadata: Metadata = { title: "Novo jogo" };

export default function NewGamePage() {
  return (
    <>
      <div>
        <Link
          href="/admin/jogos"
          className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon aria-hidden className="size-4" />
          Jogos
        </Link>
        <PageHeader title="Novo jogo" />
      </div>
      <div className="w-full max-w-2xl rounded-xl bg-card p-4 sm:p-6">
        <Suspense fallback={<Skeleton className="h-80 w-full" />}>
          <NewGame />
        </Suspense>
      </div>
    </>
  );
}

async function NewGame() {
  await requireAdmin("/admin/jogos/novo");
  return <GameEditor />;
}
