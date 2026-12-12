import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "../../tests/e2e",
  testMatch: "seo-standalone.spec.ts",
  // Start the same build twice, varying only the runtime indexing setting.
  webServer: [
    { port: 4311, allowIndexing: "false" },
    { port: 4312, allowIndexing: "true" },
  ].map(({ port, allowIndexing }) => ({
    command: "node .next/standalone/apps/web/server.js",
    port,
    env: {
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      SEO_ALLOW_INDEXING: allowIndexing,
    },
  })),
});
