/**
 * Library build (`npm run build`): emits ESM to dist/, one file per source module so consumers
 * only bundle the components they import. Storybook keeps using vite.config.ts.
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("./src", import.meta.url));

/** Bare specifiers (react, radix-ui, motion/react, ...) stay as imports; only our own code is emitted. */
const isExternal = (id: string) =>
  !id.startsWith(".") && !id.startsWith("/") && !id.startsWith("@/") && !id.startsWith("\0") && !/^[A-Za-z]:/.test(id);

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": src } },
  build: {
    outDir: "dist",
    emptyOutDir: false, // build-lib.mjs cleans dist/ once, then writes JS, types and CSS into it
    sourcemap: false, // readable unminified output instead; avoids dangling sourceMappingURL comments in apps
    minify: false,
    lib: { entry: `${src}/index.ts`, formats: ["es"] },
    rollupOptions: {
      external: isExternal,
      output: {
        preserveModules: true,
        preserveModulesRoot: src,
        entryFileNames: "[name].js",
        // Components use hooks and browser APIs: mark every module as a client module for
        // React Server Components frameworks (Next.js App Router).
        banner: '"use client";',
      },
      onwarn(warning, warn) {
        if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
        warn(warning);
      },
    },
  },
});
