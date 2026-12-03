import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Shared types, catalog and money rules come from the monorepo as TypeScript source.
  transpilePackages: ['@drama/shared'],
  cacheComponents: true,
  partialPrefetching: true,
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
