import type { NextConfig } from "next";

// Deployed under a sub-path (e.g. https://exirerp.ir/beauty): set NEXT_PUBLIC_BASE_PATH=/beauty at build time.
// Next prefixes routes, <Link> and assets; src/lib/basePath.ts prefixes the few hand-written URLs (API calls, media, share links).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  basePath,
  output: "standalone",
};

export default nextConfig;
