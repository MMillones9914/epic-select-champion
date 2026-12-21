import { defineConfig } from "vite";

// The bundle is committed so the manifest URL can be installed directly in Foundry.
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    minify: false,
    lib: {
      entry: "src/module.ts",
      formats: ["es"],
      fileName: () => "module.mjs",
    },
  },
});
