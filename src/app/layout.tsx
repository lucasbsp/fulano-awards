import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { Suspense } from "react";
import { HideOnAdmin } from "@/components/header/hide-on-admin";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SiteTheme } from "@/components/site-theme";
import { Toaster } from "@/components/ui/sonner";
import { getSiteSettings } from "@/lib/queries";
import { SITE_DESCRIPTION } from "@/lib/site";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { siteName, faviconUrl } = await getSiteSettings();
  return {
    title: { default: siteName, template: `%s | ${siteName}` },
    description: SITE_DESCRIPTION,
    // Sempre explícito: o padrão fica em public/favicon.ico, não em src/app (que mandaria no icons).
    icons: { icon: faviconUrl ?? "/favicon.ico" },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${figtree.variable} dark h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <SiteTheme />
        </Suspense>
        {/* Só suspende em rota com parâmetro dinâmico, que hoje é do admin. */}
        <Suspense fallback={null}>
          <HideOnAdmin>
            <SiteHeader />
          </HideOnAdmin>
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <HideOnAdmin>
            <SiteFooter />
          </HideOnAdmin>
        </Suspense>
        <Toaster theme="dark" position="bottom-center" />
      </body>
    </html>
  );
}
