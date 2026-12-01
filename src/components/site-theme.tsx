import { primaryColorCss } from "@/lib/colors";
import { getSiteSettings } from "@/lib/queries";

/** Troca a cor primária quando configurada. Usar dentro de <Suspense>. */
export async function SiteTheme() {
  const { primaryColor } = await getSiteSettings();
  // Só há CSS para um `#rrggbb` válido (ver primaryColorCss).
  const css = primaryColorCss(primaryColor);
  return css ? <style>{css}</style> : null;
}
