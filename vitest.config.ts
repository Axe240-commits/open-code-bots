import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@opencode/ui": new URL("./tests/stubs/opencode-ui.ts", import.meta.url).pathname,
    },
  },
  test: {
    environment: "node",
    setupFiles: ["tests/setup.ts"],
    include: ["tests/**/*.test.ts"],
  },
});
