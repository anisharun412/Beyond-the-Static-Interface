import { defineConfig } from "vite";
import { buildSync } from "esbuild";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

// Compile the same standalone native artifact as the controller before
// comparing saved component identities. Never trust a digest from a node.
const digest = entry => JSON.stringify(createHash("sha256").update(buildSync({
  absWorkingDir: fileURLToPath(new URL("../../", import.meta.url)),
  entryPoints: ["packages/catalog/src/" + entry + ".ts"], platform: "node", target: "node24",
  format: "esm", bundle: true, write: false,
}).outputFiles[0].contents).digest("hex"));

export default defineConfig({
  define: { PROSE_DIGEST: digest("prose"), FLOW_DIGEST: digest("flow"), CSV_DIGEST:digest("csv"), STORY_DIGEST:digest("story"), PORTAL_DIGEST:digest("portal") },
  clearScreen: false,
  // Discover the worker's CommonJS dependency before the first note is added.
  optimizeDeps: { include: ["webcola/dist/src/rectangle.js"] },
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
  esbuild: { jsx: "automatic" },
});
