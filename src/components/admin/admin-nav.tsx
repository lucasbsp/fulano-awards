"use client";

import { PaletteIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/jogos", label: "Jogos" },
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

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-1">
      {links.map(({ href, label }) => {
        const active =
          pathname !== null && (href === "/admin" ? pathname === href : pathname.startsWith(href));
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
