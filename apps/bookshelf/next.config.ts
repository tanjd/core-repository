import { createRequire } from "module";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);
const { version } = require("./package.json") as { version: string };

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "covers.openlibrary.org",
      },
      {
        protocol: "https",
        hostname: "books.google.com",
      },
      {
        protocol: "https",
        hostname: "assets.hardcover.app",
      },
    ],
  },
  // Required for the Docker image — generates .next/standalone + server.js
  output: "standalone",
  // API proxy is handled by src/app/api/[...path]/route.ts so that
  // BACKEND_URL is read at request time (runtime), not baked at build time.
  env: {
    NEXT_PUBLIC_VERSION: version,
  },
  // X-Frame-Options, X-Content-Type-Options, and Referrer-Policy are set by
  // Traefik's headers middleware in compose/docker-compose.bookshelf.yml.
  // The Content-Security-Policy is per-request (nonce-based), so it's set in
  // src/proxy.ts via src/lib/csp.ts rather than a static headers() entry.
};

export default nextConfig;
