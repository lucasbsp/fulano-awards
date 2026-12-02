import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
    // Capas da Steam (endereço fixo antigo e o com hash dos jogos novos).
    remotePatterns: [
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
