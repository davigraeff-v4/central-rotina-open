import { configDefaults, defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Private rehearsals and restored backups are evidence, not runnable suites.
    exclude: [...configDefaults.exclude, ".data/**", "output/**"],
  },
});
