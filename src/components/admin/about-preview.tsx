"use client";

import { useState } from "react";
import { AboutIntro } from "@/components/about/about-intro";
import { AboutPageView } from "@/components/about/about-page-view";
import type { AboutSettingsDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

type Tab = "home" | "page";

const tabs: { value: Tab; label: string }[] = [
  { value: "home", label: "Página inicial" },
  { value: "page", label: "Página Sobre" },
];

/**
 * Pré-visualização do que está no formulário (ainda sem salvar), com os mesmos componentes
 * do site. O quadro é `inert`: nada nele recebe clique, foco nem leitura por leitores de tela.
 */
export function AboutPreview({
  about,
  siteName,
}: {
  about: AboutSettingsDTO;
  siteName: string;
}) {
  const [tab, setTab] = useState<Tab>("home");
  const ready = about.displayName.trim() !== "";

  return (
    <section aria-labelledby="about-preview-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="about-preview-title" className="text-[0.8125rem] font-bold tracking-[0.1em] text-primary uppercase">
          Pré-visualização
        </h2>
        <div role="group" aria-label="Página a pré-visualizar" className="flex rounded-full border bg-background p-1">
          {tabs.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={tab === option.value}
              onClick={() => setTab(option.value)}
              className={cn(
                "flex min-h-9 cursor-pointer items-center rounded-full px-3.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-11",
                tab === option.value && "bg-primary font-bold text-primary-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground max-sm:text-[0.8125rem]">
        Mostra o que você preencheu agora, mesmo sem salvar. Só aparece no site depois de salvar
        com a área habilitada.
      </p>

      {ready ? (
        // A rolagem fica fora do trecho `inert`, para a prévia da página longa poder ser vista.
        <div
          tabIndex={0}
          role="region"
          aria-label="Pré-visualização (apenas ilustrativa)"
          className="max-h-[32rem] overflow-y-auto rounded-lg border bg-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <div inert>
            {tab === "home" ? (
              <div className="pb-6">
                <div
                  aria-hidden
                  className="flex h-16 items-center justify-center bg-primary text-sm font-black tracking-widest text-primary-foreground uppercase"
                >
                  {siteName}
                </div>
                <AboutIntro about={about} />
              </div>
            ) : (
              <AboutPageView about={about} siteName={siteName} />
            )}
          </div>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Preencha o nome para ver a pré-visualização.
        </p>
      )}
    </section>
  );
}
