import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { Suspense } from "react";
import { HideOnAdmin } from "@/components/header/hide-on-admin";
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
  const { siteName } = await getSiteSettings();
  return {
    title: { default: siteName, template: `%s | ${siteName}` },
    description: SITE_DESCRIPTION,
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
        <Toaster theme="dark" />
      </body>
    </html>
  );
}
