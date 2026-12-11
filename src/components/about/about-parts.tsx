import { ArrowRightIcon, ExternalLinkIcon, GlobeIcon, LinkIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { safeHttpsUrl } from "@/lib/about";
import { aboutInitials, type LinkIconKind } from "@/lib/about-ui";
import { cn } from "@/lib/utils";

const svgProps = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  className: "size-4.5 shrink-0",
} as const;

// Versões simples (o lucide instalado não traz ícones de marca).
function YouTubeIcon({ className }: { className?: string }) {
  return (
    <svg {...svgProps} className={cn(svgProps.className, className)}>
      <rect x="3" y="5" width="18" height="14" rx="4" />
      <path d="M10 9l5 3-5 3z" />
    </svg>
  );
}

function TwitchIcon({ className }: { className?: string }) {
  return (
    <svg {...svgProps} className={cn(svgProps.className, className)}>
      <path d="M4 4h16v11h-5l-3 3-3-3H4z" />
      <path d="M9 8v3M14 8v3" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg {...svgProps} className={cn(svgProps.className, className)}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" />
    </svg>
  );
}

export function LinkKindIcon({ kind, className }: { kind: LinkIconKind; className?: string }) {
  switch (kind) {
    case "youtube":
      return <YouTubeIcon className={className} />;
    case "twitch":
      return <TwitchIcon className={className} />;
    case "instagram":
      return <InstagramIcon className={className} />;
    case "site":
      return <GlobeIcon aria-hidden className={cn("size-4.5 shrink-0", className)} />;
    case "link":
      return <LinkIcon aria-hidden className={cn("size-4.5 shrink-0", className)} />;
  }
}

/** Seta e ícone de "abre em outro site" dos links. */
export function ArrowIcon({ className }: { className?: string }) {
  return <ArrowRightIcon aria-hidden className={cn("size-4 shrink-0", className)} />;
}

export function ExternalIcon({ className }: { className?: string }) {
  return <ExternalLinkIcon aria-hidden className={cn("size-4 shrink-0", className)} />;
}

/**
 * Link para fora do site: nova aba, sem repassar `opener`. O endereço passa de novo por
 * `safeHttpsUrl`; se não for https, nada é desenhado.
 */
export function ExternalAnchor({
  url,
  children,
  ...props
}: { url: string; children: ReactNode } & Omit<ComponentProps<"a">, "href" | "target" | "rel">) {
  const href = safeHttpsUrl(url);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
      {children}
    </a>
  );
}

/** Estilo "3D" dos botões de chamada (o mesmo traço dos botões dos jogos). */
export const ctaClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xs border-2 border-background bg-primary px-5 text-[13px] font-black tracking-[0.08em] text-primary-foreground uppercase no-underline shadow-[3px_3px_0_#5a3d00] outline-none transition-colors hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white";

export function CtaLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn(ctaClass, className)}>
      {children}
      <ArrowIcon />
    </Link>
  );
}

/** Foto (redonda ou quadrada) ou, sem foto, monograma com as iniciais. */
export function AboutAvatar({
  name,
  url,
  shape,
  size,
  alt = "",
  ring = false,
  className,
}: {
  name: string;
  url: string | null;
  shape: "round" | "square";
  size: number;
  alt?: string;
  ring?: boolean;
  className?: string;
}) {
  const classes = cn(
    "flex shrink-0 items-center justify-center overflow-hidden bg-primary text-[#5a3d00] font-black",
    shape === "round" ? "rounded-full" : "rounded-lg",
    ring && "shadow-[0_0_0_3px_var(--background),0_0_0_6px_var(--primary)]",
    className,
  );
  const style = { width: size, height: size };

  if (url) {
    return (
      <Image
        src={url}
        alt={alt}
        width={size * 2}
        height={size * 2}
        style={style}
        className={cn(classes, "object-cover")}
      />
    );
  }
  return (
    <div
      aria-hidden
      style={{ ...style, fontSize: Math.round(size * 0.34) }}
      className={cn(classes, "select-none")}
    >
      {aboutInitials(name)}
    </div>
  );
}
