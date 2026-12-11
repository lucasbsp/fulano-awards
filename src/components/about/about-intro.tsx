import { AboutAvatar, CtaLink, ExternalAnchor, LinkKindIcon, ArrowIcon } from "@/components/about/about-parts";
import { linkIconKind } from "@/lib/about-ui";
import type { AboutSettingsDTO } from "@/lib/types";
import Link from "next/link";

const chipClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-background px-3.5 text-sm font-bold text-foreground no-underline outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-w-11 max-sm:px-0";

/** Cartão ou faixa de quem organiza, logo abaixo do banner da home. */
export function AboutIntro({ about }: { about: AboutSettingsDTO | null }) {
  if (!about) return null;
  return about.placement === "strip" ? <Strip about={about} /> : <Card about={about} />;
}

function Strip({ about }: { about: AboutSettingsDTO }) {
  return (
    <section
      aria-label="Quem organiza"
      className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 border-b bg-card px-4 py-1.5 sm:px-6"
    >
      <AboutAvatar name={about.displayName} url={about.avatarUrl} shape={about.avatarShape} size={36} />
      <p className="min-w-0 text-[15px] text-muted-foreground wrap-anywhere">
        Organizado por <strong className="text-foreground">{about.displayName}</strong>
      </p>
      <Link
        href="/sobre"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-extrabold text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Conhecer o trabalho
        <ArrowIcon />
      </Link>
    </section>
  );
}

function Card({ about }: { about: AboutSettingsDTO }) {
  const links = about.links.slice(0, 3);

  return (
    <section aria-label="Quem organiza" className="mx-auto w-full max-w-[1200px] px-4 pt-6 sm:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-lg border bg-card px-4 py-4.5 sm:px-6 sm:py-5 max-sm:flex-col max-sm:items-stretch">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <AboutAvatar
            name={about.displayName}
            url={about.avatarUrl}
            shape={about.avatarShape}
            size={88}
            ring
            className="max-sm:size-16! max-sm:text-[22px]!"
          />
          <div className="min-w-0">
            <p className="text-xs font-extrabold tracking-widest text-muted-foreground uppercase">
              Organizado por
            </p>
            <p className="mt-0.5 text-[22px] leading-tight font-black wrap-anywhere sm:text-[26px]">
              {about.displayName}
            </p>
            {about.tagline && (
              <p className="mt-1 text-[15px] text-muted-foreground wrap-anywhere">{about.tagline}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 max-sm:flex-col max-sm:items-stretch">
          {links.length > 0 && (
            <ul className="flex flex-wrap gap-2.5">
              {links.map((link, index) => (
                <li key={index}>
                  <ExternalAnchor url={link.url} className={chipClass}>
                    <LinkKindIcon kind={linkIconKind(link.url)} />
                    {/* No celular só o ícone aparece; o nome continua para leitores de tela. */}
                    <span className="max-sm:sr-only">{link.label}</span>
                    <span className="sr-only">(abre em outro site)</span>
                  </ExternalAnchor>
                </li>
              ))}
            </ul>
          )}
          <CtaLink href="/sobre" className="max-sm:w-full">
            Conhecer o trabalho
          </CtaLink>
        </div>
      </div>
    </section>
  );
}
