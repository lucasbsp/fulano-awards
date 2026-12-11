import Image from "next/image";
import { ArrowIcon, ExternalAnchor } from "@/components/about/about-parts";
import type { AboutWorkDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Capa 16:9; sem imagem, um quadro neutro com a inicial do título. */
function WorkCover({ work, className }: { work: AboutWorkDTO; className?: string }) {
  return work.imageUrl ? (
    <Image
      src={work.imageUrl}
      alt=""
      width={640}
      height={360}
      className={cn("aspect-video w-full bg-muted object-cover", className)}
    />
  ) : (
    <div
      aria-hidden
      className={cn(
        "flex aspect-video w-full items-center justify-center bg-muted text-2xl font-black text-muted-foreground uppercase",
        className,
      )}
    >
      {Array.from(work.title.trim())[0] ?? "?"}
    </div>
  );
}

/** Desktop: grade de cartões. Celular: lista de linhas com miniatura. */
export function AboutWorks({ works }: { works: AboutWorkDTO[] }) {
  return (
    <>
      <ul className="mt-5 grid grid-cols-3 gap-5 max-lg:grid-cols-2 max-sm:hidden">
        {works.map((work, index) => (
          <li key={index} className="flex">
            <article className="flex w-full flex-col overflow-hidden rounded-lg border bg-card">
              <WorkCover work={work} />
              <div className="flex flex-1 flex-col px-4 pt-4 pb-1.5">
                <h3 className="text-lg leading-tight font-black wrap-anywhere">{work.title}</h3>
                <p className="mt-1.5 mb-2 text-sm leading-normal text-muted-foreground wrap-anywhere">
                  {work.description}
                </p>
                <ExternalAnchor
                  url={work.url}
                  className="mt-auto inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-extrabold text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {work.buttonLabel}
                  <ArrowIcon />
                  <span className="sr-only">: {work.title} (abre em outro site)</span>
                </ExternalAnchor>
              </div>
            </article>
          </li>
        ))}
      </ul>

      <ul className="mt-2 hidden max-sm:block">
        {works.map((work, index) => (
          <WorkRow key={index} work={work} />
        ))}
      </ul>
    </>
  );
}

function WorkRow({ work }: { work: AboutWorkDTO }) {
  return (
    <li className="border-t">
      <ExternalAnchor
        url={work.url}
        className="flex min-h-19 items-center gap-3.5 py-2.5 text-foreground no-underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <WorkCover work={work} className="w-26 shrink-0 rounded-sm text-base" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] leading-tight font-black wrap-anywhere">
            {work.title}
          </span>
          <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground wrap-anywhere">
            {work.description}
          </span>
          <span className="sr-only">
            {work.buttonLabel} (abre em outro site)
          </span>
        </span>
        <ArrowIcon className="size-4.5 text-primary" />
      </ExternalAnchor>
    </li>
  );
}
