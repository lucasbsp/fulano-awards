import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
    // Capas da Steam (endereço fixo antigo e o com hash dos jogos novos) e das outras lojas
    // (GOG, Google Play, Nintendo EUA, App Store). Com `unoptimized` ativo, a lista serve só
    // de documentação/preparação: a proteção real é a validação da capa ao gravar e o
    // `safeImageSrc` na leitura.
    remotePatterns: [
      ...[
        "shared.akamai.steamstatic.com",
        "shared.cloudflare.steamstatic.com",
        "cdn.akamai.steamstatic.com",
        "cdn.cloudflare.steamstatic.com",
      ].flatMap((hostname) =>
        ["/steam/apps/**", "/store_item_assets/steam/apps/**"].map((pathname) => ({
          protocol: "https" as const,
          hostname,
          pathname,
        })),
      ),
      ...[
        "**.gog-statics.com",
        "play-lh.googleusercontent.com",
        "assets.nintendo.com",
        "**.mzstatic.com",
      ].map((hostname) => ({ protocol: "https" as const, hostname, pathname: "/**" })),
    ],
  },
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // As edições passaram para a visão geral do admin.
  redirects: async () => [{ source: "/admin/edicoes", destination: "/admin", permanent: false }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
