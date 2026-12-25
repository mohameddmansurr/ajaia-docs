import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false, // this and agentUpgrade stop `next dev` writing an AGENTS.md into the project
  // Lets a page answer with a real 403 through forbidden().
  experimental: { authInterrupts: true, agentUpgrade: false },
  // Node-only packages: load them natively instead of bundling them. sanitize-html must stay out of this
  // list: it requires an ES module, which Vercel refuses at run time unless the two are bundled.
  serverExternalPackages: ["@electric-sql/pglite", "happy-dom", "mammoth"],
  // PGlite is the local fallback database. Deployed functions use DATABASE_URL.
  outputFileTracingExcludes: { "/**": ["./node_modules/@electric-sql/pglite/**"] },
};

export default nextConfig;
