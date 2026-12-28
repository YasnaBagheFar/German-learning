import { resolve } from "node:path"
import { defineConfig } from "vitest/config"

const here = import.meta.dirname

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(here, "src"),
      "@shared": resolve(here, "shared"),
      "@content": resolve(here, "content"),
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
})
