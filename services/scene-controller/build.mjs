import { build } from "esbuild";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = resolve(root, "apps/desktop/src-tauri/gen/controller");
mkdirSync(out, { recursive: true });
const sha = data => createHash("sha256").update(data).digest("hex");
const runtime = resolve(root, "node_modules/node-win-x64/bin/node.exe");
// Official v24.23.0 SHASUMS256.txt, win-x64/node.exe.
const pinned = "1a86b01b32f129527aaf4226c334a8f75a0d318fd021c9f05112f3b8bac08c25";
if (sha(readFileSync(runtime)) !== pinned) throw new Error("Unexpected Windows Node runtime");
copyFileSync(runtime, resolve(out, "node.exe"));
copyFileSync(resolve(root, "services/scene-controller/NODE-LICENSE.txt"), resolve(out, "NODE-LICENSE.txt"));

const options = { absWorkingDir: root, bundle: true, platform: "node", target: "node24", format: "esm", write: false };
const prose = (await build({ ...options, entryPoints: ["packages/catalog/src/prose.ts"] })).outputFiles[0].contents;
const controller = (await build({
  ...options, entryPoints: ["services/scene-controller/sidecar.mjs"],
  define: { PROSE_DIGEST: JSON.stringify(sha(prose)) },
  plugins: [{ name: "native-prose", setup(api) {
    api.onLoad({ filter: /[\\/]catalog[\\/]src[\\/]prose\.ts$/ }, () => ({
      contents: Buffer.from(prose).toString(), loader: "js",
    }));
  } }],
})).outputFiles[0].contents;
writeFileSync(resolve(out, "controller.mjs"), controller);
writeFileSync(resolve(out, "prose.mjs"), prose);
writeFileSync(resolve(process.argv[2], "checksums.json"), JSON.stringify({
  "node.exe": pinned, "controller.mjs": sha(controller), "prose.mjs": sha(prose),
}));
