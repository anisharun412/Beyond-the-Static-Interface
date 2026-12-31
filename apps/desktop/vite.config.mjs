import { defineConfig } from "vite";
import { buildSync } from "esbuild";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

// Compile the same standalone native artifact as the controller before
// comparing saved component identities. Never trust a digest from a node.
const digest = entry => JSON.stringify(createHash("sha256").update(buildSync({
  absWorkingDir: fileURLToPath(new URL("../../", import.meta.url)),
  entryPoints: ["packages/catalog/src/" + entry + ".ts"], platform: "node", target: "node24",
  format: "esm", bundle: true, write: false,
}).outputFiles[0].contents).digest("hex"));

// Keep the diagram engine out of the privileged WebView bundle. Both dev
// and installed builds load these classic scripts only inside a sandbox.
const diagramAssets = {
  "diagram-frame.html": '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'unsafe-inline\'; img-src data:"><script src="/diagram-engine.js"></script><body><script src="/diagram-frame.js"></script>',
  "mermaid-license.txt": readFileSync(new URL("../../node_modules/mermaid/LICENSE",import.meta.url)),
  "mermaid-notices.txt": readFileSync(new URL("../../node_modules/mermaid/THIRD_PARTY_NOTICES",import.meta.url)),
  "marked-license.txt": readFileSync(new URL("../../node_modules/marked/LICENSE.md",import.meta.url)),
  "diagram-engine.js": readFileSync(new URL("../../node_modules/mermaid/dist/mermaid.min.js",import.meta.url)),
  "diagram-frame.js": readFileSync(new URL("./diagram-frame.js",import.meta.url)),
};
export default defineConfig({
  plugins:[{name:"isolated-diagrams",
    // The diagram document needs local Mermaid styles. Keep the main
    // document's original style restriction in addition to the Tauri CSP.
    transformIndexHtml(html,ctx) {
      if(ctx.server)return html;
      // One placeholder only. Tauri replaces each occurrence independently
      // and registers the resulting value in its response header.
      return html.replace("<head>",`<head><meta id="work-style-policy" http-equiv="Content-Security-Policy" content="style-src 'self' 'nonce-__TAURI_STYLE_NONCE__'">`);
    },
    generateBundle(){
      for(const [fileName,source] of Object.entries(diagramAssets)) this.emitFile({type:"asset",fileName,source});
    },
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const key=req.url?.slice(1);
        if(!Object.hasOwn(diagramAssets,key))return next();
        res.setHeader("Content-Type",key.endsWith(".js")?"text/javascript":key.endsWith(".txt")?"text/plain":"text/html");
        res.end(diagramAssets[key]);
      });
    }
  }],
  define: { STUDIO_DIGEST:digest("studio"), COMPOSITION_DIGEST:digest("composition"), TRACE_DIGEST:digest("trace"), CINEMA_DIGEST:digest("cinema"), PROSE_DIGEST: digest("prose"), FLOW_DIGEST: digest("flow"), CSV_DIGEST:digest("csv"), STORY_DIGEST:digest("story"), PORTAL_DIGEST:digest("portal"), STAGE_DIGEST:digest("stage"), PERFORMANCE_DIGEST:digest("performance"), FIGURE_DIGEST:digest("figure"), ASSEMBLY_DIGEST:digest("assembly"), MERMAID_DIGEST:digest("mermaid") },
  clearScreen: false,
  // Discover the worker's CommonJS dependency before the first note is added.
  optimizeDeps: { include: ["webcola/dist/src/rectangle.js"] },
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
  esbuild: { jsx: "automatic" },
});
