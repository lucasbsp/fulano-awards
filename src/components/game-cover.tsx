"use client";

import { ImageOffIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  src: string;
  alt: string;
  /** "wide": capa larga; "icon": ícone quadrado sobre o próprio ícone desfocado. */
  coverStyle?: "wide" | "icon";
  /** "sm" suaviza menos o fundo desfocado (miniaturas). */
  size?: "md" | "sm";
  sizes?: string;
  loading?: "lazy" | "eager";
  /** Classes do contêiner. */
  className?: string;
  /** Classes da imagem (nas duas camadas, no modo "icon"). */
  imgClassName?: string;
  /** Classes da caixa do ícone (modo "icon"), para reposicioná-lo. */
  iconBoxClassName?: string;
  /** Chamada quando a imagem principal carrega, com o tamanho natural (usada na prévia do admin). */
  onImageLoad?: (size: { width: number; height: number }) => void;
};

export function GameCover({
  src,
  alt,
  coverStyle = "wide",
  size = "md",
  sizes,
  loading,
  className,
  imgClassName,
  iconBoxClassName,
  onImageLoad,
}: Props) {
  // A falha vale para o `src` em que ocorreu; trocar o `src` tenta de novo.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  function reportSize(event: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    if (onImageLoad && naturalWidth > 0 && naturalHeight > 0) {
      onImageLoad({ width: naturalWidth, height: naturalHeight });
    }
  }

  // Sem endereço seguro (ou com falha ao carregar), mostra o espaço reservado.
  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "flex aspect-[460/215] w-full items-center justify-center bg-muted text-muted-foreground",
          className,
        )}
      >
        <ImageOffIcon aria-hidden className="size-1/4 max-h-10 max-w-10 opacity-60" />
      </div>
    );
  }

  if (coverStyle === "wide") {
    return (
      <Image
        src={src}
        alt={alt}
        width={460}
        height={215}
        sizes={sizes}
        loading={loading}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        onLoad={reportSize}
        className={cn("aspect-[460/215] w-full bg-muted object-cover", className, imgClassName)}
      />
    );
  }

  return (
    <div
      className={cn("relative aspect-[460/215] w-full overflow-hidden bg-muted", className)}
    >
      <Image
        src={src}
        alt=""
        aria-hidden
        fill
        sizes={sizes}
        loading={loading}
        referrerPolicy="no-referrer"
        className={cn(
          "scale-125 object-cover brightness-75",
          size === "sm" ? "blur-[6px]" : "blur-xl",
          imgClassName,
        )}
      />
      <div
        className={cn(
          "absolute inset-y-[11%] left-1/2 aspect-square -translate-x-1/2",
          iconBoxClassName,
        )}
      >
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          loading={loading}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          onLoad={reportSize}
          className={cn("rounded-[18%] object-contain shadow-lg", imgClassName)}
        />
      </div>
    </div>
  );
}
