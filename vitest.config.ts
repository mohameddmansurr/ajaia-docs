import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "server-only": `${root}tests/server-only-stub.ts`,
      "@": root.replace(/[\\/]$/, ""),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 20_000, // the tests check behaviour, not speed: allow for busy machines
    // Each test file gets its own in-memory Postgres, so files can run in parallel.
    env: { PGLITE_DIR: "memory://", DATABASE_URL: "", SESSION_SECRET: "test-secret-that-is-long-enough-000" },
  },
});
