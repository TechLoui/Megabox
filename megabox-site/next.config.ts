import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // Static hosting (Hostinger/Apache) expects pretty URLs to resolve to `path/index.html`.
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
