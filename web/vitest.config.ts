import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import path from "path"

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    pool: "vmThreads",
    maxWorkers: 2,
    globals: true,
    setupFiles: ["./vitest.setup.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/**",
        ".next/**",
        "**/*.config.*",
        "**/dist/**",
        "**/*.d.ts",
        "vitest.setup.tsx",
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./"),
      "@/app": path.resolve(import.meta.dirname, "./app"),
      "@/hooks": path.resolve(import.meta.dirname, "./hooks"),
      "@/utils": path.resolve(import.meta.dirname, "./utils"),
      "@/components": path.resolve(import.meta.dirname, "./components"),
      "@image-everything/contracts": path.resolve(
        import.meta.dirname,
        "../packages/image-contracts/src/index.ts"
      ),
      zod: path.resolve(import.meta.dirname, "./node_modules/zod/index.js"),
    },
  },
})
