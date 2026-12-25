import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false, // this and agentUpgrade stop `next dev` writing an AGENTS.md into the project
  // Lets a page answer with a real 403 through forbidden().
  experimental: { authInterrupts: true, agentUpgrade: false },
  // Node-only packages: load them with native require instead of bundling them.
  serverExternalPackages: ["@electric-sql/pglite", "happy-dom", "mammoth", "sanitize-html"],
  // PGlite is the local fallback database. Deployed functions use DATABASE_URL.
  outputFileTracingExcludes: { "/**": ["./node_modules/@electric-sql/pglite/**"] },
};

export default nextConfig;
