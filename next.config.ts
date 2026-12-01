import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native SQLite driver and the PDF parser must run from node_modules, not the bundle.
  serverExternalPackages: ["better-sqlite3", "unpdf"],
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
