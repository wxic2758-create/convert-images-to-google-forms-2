import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // Keep development caches out of Cloudflare's production assets directory.
  distDir: process.env.NODE_ENV === "development" ? ".next" : "dist",
  devIndicators: false,
  // Route contracts and canonical URLs are normalized to a trailing slash by
  // the engine, so the exported file layout has to match them exactly.
  trailingSlash: true,
  turbopack: {
    root: process.cwd(),
  },
  experimental: {
    cpus: 2,
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
