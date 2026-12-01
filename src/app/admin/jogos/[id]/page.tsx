import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GameEditor } from "@/components/admin/game-editor";
import { PageHeader } from "@/components/admin/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/dal";
import { getGame } from "@/lib/queries";
import { idSchema } from "@/lib/validation";

// Área restrita: dispensa a validação de navegação instantânea (ver docs/SPEC.md).
export const instant = false;
export const metadata: Metadata = { title: "Editar jogo" };

export default function EditGamePage({ params }: PageProps<"/admin/jogos/[id]">) {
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
        <PageHeader title="Editar jogo" />
      </div>
      <div className="w-full max-w-2xl rounded-xl bg-card p-4 sm:p-6">
        <Suspense fallback={<Skeleton className="h-80 w-full" />}>
          <EditGame params={params} />
        </Suspense>
      </div>
    </>
  );
}

async function EditGame({ params }: Pick<PageProps<"/admin/jogos/[id]">, "params">) {
  await requireAdmin("/admin/jogos");
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();

  const game = await getGame(id.data);
  if (!game) notFound();

  return <GameEditor game={game} />;
}
