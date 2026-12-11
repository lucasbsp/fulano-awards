import Link from "next/link";
import { Suspense } from "react";
import { AboutAvatar, ArrowIcon } from "@/components/about/about-parts";
import { getPublicAbout, getSiteSettings } from "@/lib/queries";

/** Rodapé de todas as páginas públicas (o admin o esconde no layout). */
export function SiteFooter() {
  return (
    <Suspense fallback={null}>
      <FooterContent />
    </Suspense>
  );
}

async function FooterContent() {
  const [about, { siteName }] = await Promise.all([
    getPublicAbout(),
    getSiteSettings(),
  ]);
  // Depois das leituras acima, que já tornam a renderização dinâmica.
  const year = new Date().getFullYear();

  return (
    <footer className="border-t bg-background">
      {about && (
        <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <AboutAvatar
              name={about.displayName}
              url={about.avatarUrl}
              shape={about.avatarShape}
              size={36}
            />
            <div className="min-w-0">
              <p className="text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
                Organizado por
              </p>
              <p className="text-[15px] font-extrabold wrap-anywhere">{about.displayName}</p>
            </div>
          </div>
          <Link
            href="/sobre"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 pl-2 text-sm font-extrabold text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Sobre
            <ArrowIcon />
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0 px-4 text-[13px] text-muted-foreground max-[360px]:flex-col max-[360px]:items-start max-[360px]:pb-3 sm:px-8">
        <Link
          href="/privacidade"
          className="flex min-h-11 items-center underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Política de privacidade
        </Link>
        <p>
          © {year} {siteName}
        </p>
      </div>
    </footer>
  );
}
