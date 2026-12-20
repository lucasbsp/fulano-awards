"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Indicados" },
  { href: "/resultados", label: "Resultados" },
] as const;

/** Abas do site quando há resultados para ver. */
export function HeaderTabs({ className }: { className?: string }) {
  // Em rota com parâmetro dinâmico o usePathname suspende.
  return (
    <Suspense fallback={<TabList pathname={null} className={className} />}>
      <CurrentTabList className={className} />
    </Suspense>
  );
}

function CurrentTabList({ className }: { className?: string }) {
  return <TabList pathname={usePathname()} className={className} />;
}

function TabList({ pathname, className }: { pathname: string | null; className?: string }) {
  return (
    <nav aria-label="Principal" className={cn("flex gap-1", className)}>
      {links.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-12 items-center border-b-3 border-transparent px-4 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:min-h-18",
              active && "border-primary font-bold text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
