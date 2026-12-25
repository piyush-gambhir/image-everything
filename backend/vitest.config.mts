import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({



  oxc: {
    decorator: { legacy: true, emitDecoratorMetadata: true },
  },
  test: {
    environment: "node",
    maxWorkers: 2,
    globals: true,
    include: ["__tests__/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "@image-everything/contracts": path.resolve(
        import.meta.dirname,
        "../packages/image-contracts/src/index.ts",
      ),
      zod: path.resolve(import.meta.dirname, "./node_modules/zod/index.js"),
    },
  },
});
