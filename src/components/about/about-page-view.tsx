import { AboutBio } from "@/components/about/about-bio";
import {
  AboutAvatar,
  ArrowIcon,
  CtaLink,
  ExternalAnchor,
  ExternalIcon,
  LinkKindIcon,
  ctaClass,
} from "@/components/about/about-parts";
import { AboutWorks } from "@/components/about/about-works";
import { displayHost, linkIconKind } from "@/lib/about-ui";
import type { AboutSettingsDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

const trophy =
  "M-14-22h28v6h10v6c0 9-6 14-12 15-2 5-5 8-9 9v8h9v8h-24v-8h9v-8c-4-1-7-4-9-9-6-1-12-6-12-15v-6h10z";
const star = "M0-20l5 15 15 5-15 5-5 15-5-15-15-5 15-5z";

/** Faixa dourada decorativa, com os mesmos enfeites do banner. */
function Band() {
  const items: [string, number, number, number, number, string][] = [
    [trophy, 90, 70, 1.5, -14, "#fff1c7"],
    [star, 230, 190, 1.4, 8, "#fff1c7"],
    [trophy, 190, 285, 1, 12, "#8a6ae0"],
    [star, 60, 235, 2, 20, "#52c795"],
    [trophy, 1110, 85, 1.6, 13, "#8a6ae0"],
    [star, 975, 55, 1.1, -10, "#52c795"],
    [trophy, 1010, 270, 1.1, -9, "#fff1c7"],
    [star, 1140, 225, 1.9, 15, "#fff1c7"],
  ];
  return (
    <div aria-hidden className="relative h-24 overflow-hidden bg-primary sm:h-37.5">
      <svg
        viewBox="0 0 1200 340"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        {items.map(([d, x, y, s, r, fill], index) => (
          <path
            key={index}
            d={d}
            fill={fill}
            transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}
          />
        ))}
      </svg>
    </div>
  );
}

/** Conteúdo da página `/sobre` (também usado na pré-visualização do painel). */
export function AboutPageView({ about, siteName }: { about: AboutSettingsDTO; siteName: string }) {
  const { primaryButton, links, works, bio } = about;
  const showBio = Boolean(bio?.trim());
  const showLinks = links.length > 0;

  return (
    <>
      <Band />
      <div className="mx-auto w-full max-w-[1100px] px-4 sm:px-6">
        <div className="-mt-11 flex flex-col sm:-mt-16 sm:flex-row sm:flex-wrap sm:items-start sm:gap-x-7 sm:gap-y-6">
          <AboutAvatar
            name={about.displayName}
            url={about.avatarUrl}
            shape={about.avatarShape}
            size={128}
            alt={about.displayName}
            ring
            className="relative z-10 max-sm:size-22! max-sm:text-[30px]!"
          />
          {/* No desktop o texto começa logo abaixo da faixa; só a foto a invade. */}
          <div className="mt-5 min-w-0 sm:mt-20 sm:min-w-70 sm:flex-1">
            <p className="text-xs font-extrabold tracking-widest text-muted-foreground uppercase">
              Organizado por
            </p>
            <h1 className="mt-0.5 font-heading text-[30px] leading-[1.1] font-black wrap-anywhere uppercase sm:text-[40px]">
              {about.displayName}
            </h1>
            {about.tagline && (
              <p className="mt-1.5 text-base text-muted-foreground wrap-anywhere sm:text-lg">
                {about.tagline}
              </p>
            )}
          </div>
          {primaryButton && (
            <div className="mt-4 sm:mt-22">
              <ExternalAnchor url={primaryButton.url} className={cn(ctaClass, "max-sm:w-full")}>
                {primaryButton.label}
                <ArrowIcon />
                <span className="sr-only">(abre em outro site)</span>
              </ExternalAnchor>
            </div>
          )}
        </div>

        {(showBio || showLinks) && (
          <div
            className={cn(
              "mt-8 grid gap-8 sm:mt-12 sm:gap-12",
              showBio && showLinks && "sm:grid-cols-2",
            )}
          >
            {showBio && bio && (
              <section aria-labelledby="sobre-bio" className="min-w-0">
                <h2 id="sobre-bio" className="mb-3.5 text-[22px] font-black text-primary">
                  Sobre
                </h2>
                <AboutBio text={bio} />
              </section>
            )}
            {showLinks && (
              <aside aria-labelledby="sobre-links" className="min-w-0">
                <div className="overflow-hidden rounded-lg border bg-card">
                  <h2
                    id="sobre-links"
                    className="p-4 text-base font-black tracking-wider text-primary uppercase"
                  >
                    Onde encontrar
                  </h2>
                  <nav aria-label="Onde encontrar">
                    <ul>
                      {links.map((link, index) => (
                        <li key={index}>
                          <ExternalAnchor
                            url={link.url}
                            className="flex min-h-14 items-center gap-3 border-t px-4 py-2 text-foreground no-underline outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                          >
                            <LinkKindIcon kind={linkIconKind(link.url)} className="size-5.5" />
                            <span className="min-w-0 flex-1">
                              <span className="block text-[15px] font-extrabold wrap-anywhere">
                                {link.label}
                              </span>
                              <span className="block text-[13px] text-muted-foreground wrap-anywhere">
                                {displayHost(link.url)}
                              </span>
                            </span>
                            <ExternalIcon className="text-muted-foreground" />
                            <span className="sr-only">(abre em outro site)</span>
                          </ExternalAnchor>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </div>
                <p className="mx-1 mt-3 text-[13px] leading-normal text-muted-foreground">
                  Os links abrem em outro site, fora do {siteName}.
                </p>
              </aside>
            )}
          </div>
        )}

        {works.length > 0 && (
          <section aria-labelledby="sobre-destaques" className="mt-10 sm:mt-16">
            <h2
              id="sobre-destaques"
              className="text-[22px] font-black text-primary uppercase sm:text-[26px]"
            >
              Trabalhos em destaque
            </h2>
            <AboutWorks works={works} />
          </section>
        )}

        <section className="mt-10 pb-10 sm:mt-16 sm:pb-16">
          <div className="flex flex-col gap-4 rounded-lg border-4 border-primary px-4.5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6">
            <p className="text-lg font-bold text-primary uppercase max-sm:text-center sm:text-xl">
              Gostou? Volte e vote nas categorias.
            </p>
            <CtaLink href="/" className="max-sm:w-full">
              Voltar para a votação
            </CtaLink>
          </div>
        </section>
      </div>
    </>
  );
}
