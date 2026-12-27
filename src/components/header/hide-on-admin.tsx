"use client";

import { usePathname } from "next/navigation";

/**
 * O admin tem cabeçalho próprio e a cerimônia é tela cheia: o cabeçalho e o
 * rodapé do site não aparecem neles. Usar dentro de <Suspense>.
 */
export function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hidden =
    pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/cerimonia";
  return hidden ? null : children;
}
