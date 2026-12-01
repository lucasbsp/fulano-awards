import Link from "next/link";
import { GameForm } from "@/components/admin/game-form";
import { getActiveEdition, listCategories, type GameDetail } from "@/lib/queries";

/** Carrega as categorias da edição ativa e mostra o formulário de jogo. */
export async function GameEditor({ game }: { game?: GameDetail }) {
  const [edition, categories] = await Promise.all([getActiveEdition(), listCategories()]);

  if (!edition) {
    return (
      <p>
        Antes de cadastrar jogos,{" "}
        <Link href="/admin" className="underline">
          crie ou ative uma edição
        </Link>
        .
      </p>
    );
  }

  return <GameForm game={game} categories={categories.map(({ id, name }) => ({ id, name }))} />;
}
