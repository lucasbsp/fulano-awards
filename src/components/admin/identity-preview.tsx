import Image from "next/image";
import type { CSSProperties } from "react";
import { categoryBandStyle, categoryCardStyle } from "@/components/awards/theme";
import { DEFAULT_PRIMARY_COLOR, editionTones, readableTextOn } from "@/lib/colors";
import type { EditionDTO, VotingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type PreviewDevice = "desktop" | "phone";

// Os mesmos textos do topo da página de votação.
const statusLabels: Record<VotingStatus, string> = {
  draft: "Em breve",
  open: "Votação aberta",
  closed: "Votação encerrada",
};

type Props = {
  title: string;
  /** Cor digitada; `null` = padrão. */
  primaryColor: string | null;
  logoUrl: string | null;
  edition: Pick<EditionDTO, "name" | "year" | "votingStatus" | "accentColor" | "bannerColor" | "bannerUrl"> | null;
  device: PreviewDevice;
};

/** Miniatura da página inicial com o que está no formulário, antes de salvar. */
export function IdentityPreview({ title, primaryColor, logoUrl, edition, device }: Props) {
  const primary = primaryColor ?? DEFAULT_PRIMARY_COLOR;
  // Sempre definidas aqui: a prévia nunca herda a cor já salva do site.
  const theme = {
    "--primary": primary,
    "--primary-foreground": readableTextOn(primary),
    "--ring": primary,
  } as CSSProperties;

  return (
    <div
      className={cn(
        "@container overflow-hidden rounded-xl border bg-background",
        device === "phone" && "mx-auto w-[390px] max-w-full",
      )}
      style={theme}
    >
      {/* Mesmo fundo do cabeçalho do site. */}
      <div className="flex items-center justify-between gap-3 border-t-4 border-t-primary bg-[#141414] px-4 py-3">
        {logoUrl ? (
          <Image
            src={logoUrl}
            alt={title}
            width={400}
            height={80}
            className="h-8 w-auto max-w-37.5 object-contain object-left"
          />
        ) : (
          <span className="min-w-0 font-black wrap-anywhere text-primary uppercase">{title}</span>
        )}
        <span className="shrink-0 rounded-full border-2 border-primary px-3.5 py-1 text-[0.8125rem] font-bold text-primary">
          Entrar
        </span>
      </div>

      <Hero edition={edition} />

      <div className="px-4 py-6 text-center">
        <p className="inline-block rounded-lg border-4 border-primary px-5 py-3.5 text-sm font-bold text-primary uppercase">
          Escolha o seu favorito em cada categoria
        </p>
      </div>

      <div className="p-4" style={categoryBandStyle(0, null, false)}>
        <div
          className="border border-(--edge) p-4 font-black text-white"
          style={categoryCardStyle(0, null)}
        >
          Categoria de exemplo
        </div>
      </div>
    </div>
  );
}

function Hero({ edition }: { edition: Props["edition"] }) {
  if (!edition) {
    return (
      <p className="bg-primary px-4 py-12 text-center text-primary-foreground">Sem edição ativa</p>
    );
  }

  const { name, year, votingStatus, accentColor, bannerColor, bannerUrl } = edition;
  const tones = editionTones(accentColor);
  const style = {
    backgroundColor: bannerColor ?? DEFAULT_PRIMARY_COLOR,
    "--edition": tones.fill,
    "--edition-outline": tones.outline,
    "--edition-label": tones.label,
  } as CSSProperties;

  return (
    <div
      className="relative isolate overflow-hidden px-4 py-9 text-center @md:py-12"
      style={style}
    >
      {bannerUrl && (
        <>
          <Image src={bannerUrl} alt="" fill sizes="700px" className="-z-10 object-cover" />
          <span aria-hidden className="absolute inset-0 -z-10 bg-black/30" />
        </>
      )}
      <p className="text-2xl leading-none font-black text-balance break-words text-(--edition) uppercase [-webkit-text-stroke:3px_var(--edition-outline)] [paint-order:stroke_fill] [text-shadow:2px_2px_0_var(--edition-outline),4px_4px_0_var(--edition-outline)] @md:text-4xl">
        {name.trim().endsWith(String(year)) ? name : `${name} ${year}`}
      </p>
      <p className="mx-auto mt-4 w-fit border-2 border-(--edition-outline) bg-(--edition) px-4 py-2 text-xs font-bold tracking-widest text-(--edition-label) uppercase @md:text-sm">
        {statusLabels[votingStatus]}
      </p>
    </div>
  );
}
