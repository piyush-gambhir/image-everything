import path from "node:path";

import { defineConfig } from "vitest/config";

const dependencyFallback =
  process.env.IMAGE_EVERYTHING_TEST_DEPENDENCY_FALLBACK === "1";

export default defineConfig({
  root: import.meta.dirname,
  test: {
    environment: "node",
    maxWorkers: 2,
    include: ["__tests__/**/*.test.ts"],
  },
  resolve: {
    alias: dependencyFallback
      ? {
          zod: path.resolve(
            import.meta.dirname,
            "../../backend/node_modules/zod",
          ),
        }
      : {},
  },
});
