"use client";

import { usePathname } from "next/navigation";

/** O admin tem cabeçalho próprio: o do site não aparece lá. Usar dentro de <Suspense>. */
export function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const admin = pathname === "/admin" || pathname.startsWith("/admin/");
  return admin ? null : children;
}
