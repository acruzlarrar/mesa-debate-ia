import path from "node:path"
import { defineConfig } from "vitest/config"

const raiz = import.meta.dirname

export default defineConfig({
  resolve: {
    alias: {
      "@": raiz,
      // "server-only" lanza un error fuera de Next; en las pruebas se usa su versión vacía
      "server-only": path.join(raiz, "node_modules/server-only/empty.js"),
    },
  },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
})
