import Image from "next/image";
import { CategoryArt } from "@/components/awards/category-art";
import { categoryBandStyle, categoryCardStyle } from "@/components/awards/theme";

type Props = {
  /** Posição na lista: define as cores quando não há cor própria. */
  tone: number;
  color: string | null;
  name: string;
  imageUrl: string | null;
  bannerUrl: string | null;
  /** Categoria já salva: sem imagem, mostra a arte automática dela. */
  art?: { id: number; slug: string };
};

/** Miniatura de como a seção da categoria fica na página de votação. */
export function CategoryPreview({ tone, color, name, imageUrl, bannerUrl, art }: Props) {
  return (
    <div
      role="group"
      aria-label="Prévia da categoria"
      className="relative isolate shrink-0 overflow-hidden rounded-lg p-3.5"
      style={categoryBandStyle(tone, color, bannerUrl !== null)}
    >
      {bannerUrl && (
        <Image src={bannerUrl} alt="" fill sizes="600px" className="-z-10 object-cover" />
      )}
      <div
        className="flex items-center justify-between gap-2.5 border border-(--edge) p-3.5 text-white"
        style={categoryCardStyle(tone, color)}
      >
        <p className="min-w-0 font-black wrap-anywhere">{name.trim() || "Nome da categoria"}</p>
        <div className="relative aspect-[11/5] w-27.5 shrink-0 overflow-hidden bg-[#1b1b1b]">
          {imageUrl ? (
            <Image src={imageUrl} alt="" fill sizes="110px" className="object-cover" />
          ) : (
            art && <CategoryArt id={art.id} slug={art.slug} className="absolute inset-0 size-full" />
          )}
          <span aria-hidden className="absolute inset-0 bg-black/50" />
        </div>
      </div>
    </div>
  );
}
