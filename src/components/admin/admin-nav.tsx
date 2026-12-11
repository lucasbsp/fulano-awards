"use client";

import { CheckIcon, ChevronDownIcon, PaletteIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/jogos", label: "Jogos" },
  { href: "/admin/sobre", label: "Sobre" },
  { href: "/admin/privacidade", label: "Privacidade" },
  { href: "/admin/identidade", label: "Identidade visual" },
] as const;

export function AdminNav() {
  // Em rota com parâmetro dinâmico (/admin/jogos/[id]) o usePathname suspende.
  return (
    <Suspense fallback={<NavLinks pathname={null} />}>
      <CurrentNavLinks />
    </Suspense>
  );
}

function CurrentNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

function isActive(href: string, pathname: string | null) {
  return (
    pathname !== null &&
    (href === "/admin" ? pathname === href : pathname.startsWith(href))
  );
}

/** Só no celular: um seletor "você está em…" no lugar das abas. */
function MobileNav({ pathname }: { pathname: string | null }) {
  const [open, setOpen] = useState(false);
  const current =
    links.find(({ href }) => isActive(href, pathname)) ?? links[0];
  return (
    <div className="py-2 sm:hidden">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          aria-label={`Seção do painel: ${current.label}`}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-card px-4 text-left font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {current.label}
          <ChevronDownIcon
            aria-hidden
            className={cn(
              "size-5 shrink-0 transition-transform",
              open && "rotate-180",
            )}
          />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--anchor-width) gap-0 p-1">
          {links.map(({ href, label }) => {
            const active = href === current.href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-2 rounded-md px-3 font-semibold outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                  active && "font-bold text-primary",
                )}
              >
                {label}
                {active && <CheckIcon aria-hidden className="size-4.5" />}
              </Link>
            );
          })}
        </PopoverContent>
      </Popover>
    </div>
  );
}

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <>
      <MobileNav pathname={pathname} />
      <DesktopNav pathname={pathname} />
    </>
  );
}

function DesktopNav({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-1 max-sm:hidden">
      {links.map(({ href, label }) => {
        const active = isActive(href, pathname);
        // Fica à direita, em destaque.
        const identity = href === "/admin/identidade";
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-12 items-center gap-2 border-b-3 border-transparent px-4 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
              active && "border-primary font-bold text-foreground",
              identity && "ml-auto font-bold text-primary",
            )}
          >
            {identity && <PaletteIcon aria-hidden className="size-4.5" />}
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
