import { build } from "esbuild";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = resolve(root, "apps/desktop/src-tauri/gen/controller");
mkdirSync(out, { recursive: true });
const sha = data => createHash("sha256").update(data).digest("hex");
// Native tests and Tauri packaging can read the same resource directory.
// Publish complete files and leave running copies of the same build in place.
function publish(name, bytes, digest = sha(bytes)) {
  const path = resolve(out, name);
  try {
    if (sha(readFileSync(path)) === digest) return;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const temporary = path + "." + randomUUID() + ".tmp";
  try {
    writeFileSync(temporary, bytes, { flag: "wx" });
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}
const runtime = resolve(root, "node_modules/node-win-x64/bin/node.exe");
// Official v24.23.0 SHASUMS256.txt, win-x64/node.exe.
const pinned = "1a86b01b32f129527aaf4226c334a8f75a0d318fd021c9f05112f3b8bac08c25";
const node = readFileSync(runtime);
if (sha(node) !== pinned) throw new Error("Unexpected Windows Node runtime");
publish("node.exe", node, pinned);
publish("NODE-LICENSE.txt", readFileSync(resolve(root, "services/scene-controller/NODE-LICENSE.txt")));

const options = { absWorkingDir: root, bundle: true, platform: "node", target: "node24", format: "esm", write: false };
// The debug host and installer share the resource directory. Keep these
// bytes independent of Cargo's profile. Rust gates disposable fixtures.
const provider = (await build({ ...options,
  entryPoints: ["services/scene-controller/provider-runner.mjs"] })).outputFiles[0].contents;
publish("provider-runner.mjs", provider);
const work = (await build({...options,entryPoints:["services/scene-controller/work-runner.mjs"],
  banner:{js:'import {createRequire as nodeRequire} from "node:module";const require=nodeRequire(import.meta.url);'}
})).outputFiles[0].contents;
publish("work-runner.mjs",work);
const sdkWorker = (await build({ ...options, entryPoints: ["services/agent-runtime/sdk-worker.mjs"],
  define:{DYUI_QUICKJS:JSON.stringify(readFileSync(resolve(root,
    "node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm")).toString("base64"))},
  banner: { js: 'import { createRequire as createNodeRequire } from "node:module"; const require = createNodeRequire(import.meta.url);' },
})).outputFiles[0].contents;
const cliPackage = resolve(root, "node_modules/@anthropic-ai/claude-agent-sdk-win32-x64");
const cli = readFileSync(resolve(cliPackage, "claude.exe"));
const cliHash = sha(cli);
publish("sdk-worker.mjs", sdkWorker);
publish("claude.exe", cli, cliHash);
publish("CLAUDE-LICENSE.md", readFileSync(resolve(cliPackage, "LICENSE.md")));
publish("MCP-LICENSE.txt", readFileSync(resolve(root, "node_modules/@modelcontextprotocol/sdk/LICENSE")));
const agent = (await build({ ...options, entryPoints: ["services/agent-runtime/sidecar.mjs"] })).outputFiles[0].contents;
writeFileSync(resolve(process.argv[2], "agent.base64"), Buffer.from(agent).toString("base64"));
const prose = (await build({ ...options, entryPoints: ["packages/catalog/src/prose.ts"] })).outputFiles[0].contents;
const flow = (await build({ ...options, entryPoints: ["packages/catalog/src/flow.ts"] })).outputFiles[0].contents;
const studio = (await build({ ...options, entryPoints:["packages/catalog/src/studio.ts"] })).outputFiles[0].contents;
const composition = (await build({ ...options, entryPoints:["packages/catalog/src/composition.ts"] })).outputFiles[0].contents;
const traceModule = (await build({ ...options, entryPoints:["packages/catalog/src/trace.ts"] })).outputFiles[0].contents;
const cinema = (await build({ ...options, entryPoints:["packages/catalog/src/cinema.ts"] })).outputFiles[0].contents;
const assembly = (await build({ ...options, entryPoints:["packages/catalog/src/assembly.ts"] })).outputFiles[0].contents;
const figure = (await build({ ...options, entryPoints:["packages/catalog/src/figure.ts"] })).outputFiles[0].contents;
const performanceModule = (await build({ ...options, entryPoints:["packages/catalog/src/performance.ts"] })).outputFiles[0].contents;
const stage = (await build({ ...options, entryPoints:["packages/catalog/src/stage.ts"] })).outputFiles[0].contents;
const mermaid = (await build({ ...options, entryPoints:["packages/catalog/src/mermaid.ts"] })).outputFiles[0].contents;
const portal = (await build({ ...options, entryPoints:["packages/catalog/src/portal.ts"] })).outputFiles[0].contents;
const story = (await build({ ...options, entryPoints:["packages/catalog/src/story.ts"] })).outputFiles[0].contents;
const csv = (await build({ ...options, entryPoints:["packages/catalog/src/csv.ts"] })).outputFiles[0].contents;
const controller = (await build({
  ...options, entryPoints: ["services/scene-controller/sidecar.mjs"],
  define: { STUDIO_DIGEST: JSON.stringify(sha(studio)), COMPOSITION_DIGEST: JSON.stringify(sha(composition)), TRACE_DIGEST: JSON.stringify(sha(traceModule)), CINEMA_DIGEST: JSON.stringify(sha(cinema)), PROSE_DIGEST: JSON.stringify(sha(prose)), FLOW_DIGEST: JSON.stringify(sha(flow)), CSV_DIGEST:JSON.stringify(sha(csv)), STAGE_DIGEST:JSON.stringify(sha(stage)), PERFORMANCE_DIGEST: JSON.stringify(sha(performanceModule)), FIGURE_DIGEST: JSON.stringify(sha(figure)), ASSEMBLY_DIGEST: JSON.stringify(sha(assembly)), MERMAID_DIGEST:JSON.stringify(sha(mermaid)), PORTAL_DIGEST:JSON.stringify(sha(portal)), STORY_DIGEST:JSON.stringify(sha(story)) },
  plugins: [{ name: "native-components", setup(api) {
    api.onLoad({ filter: /[\\/]catalog[\\/]src[\\/](prose|flow|csv|story|portal|mermaid|stage)\.ts$/ }, ({ path }) => ({
      contents: Buffer.from(path.endsWith("stage.ts") ? stage : path.endsWith("mermaid.ts") ? mermaid : path.endsWith("portal.ts") ? portal : path.endsWith("story.ts") ? story : path.endsWith("flow.ts") ? flow : path.endsWith("csv.ts") ? csv : prose).toString(), loader: "js",
    }));
  } }],
})).outputFiles[0].contents;
publish("controller.mjs", controller);
publish("prose.mjs", prose);
publish("flow.mjs", flow);
publish("csv.mjs",csv);
publish("story.mjs",story);
publish("portal.mjs",portal);
publish("mermaid.mjs",mermaid);
publish("stage.mjs",stage);
publish("performance.mjs",performanceModule);
publish("figure.mjs",figure);
publish("assembly.mjs",assembly);
publish("cinema.mjs",cinema);
publish("composition.mjs",composition);
publish("studio.mjs",studio);
publish("trace.mjs",traceModule);
writeFileSync(resolve(process.argv[2], "checksums.json"), JSON.stringify({
  "node.exe": pinned, "controller.mjs": sha(controller), "prose.mjs": sha(prose), "flow.mjs": sha(flow), "csv.mjs":sha(csv), "story.mjs":sha(story), "portal.mjs":sha(portal), "mermaid.mjs":sha(mermaid), "stage.mjs":sha(stage), "performance.mjs":sha(performanceModule), "figure.mjs":sha(figure), "assembly.mjs":sha(assembly), "cinema.mjs":sha(cinema), "trace.mjs":sha(traceModule), "composition.mjs":sha(composition), "studio.mjs":sha(studio),
  "sdk-worker.mjs": sha(sdkWorker), "claude.exe": cliHash,
  "provider-runner.mjs": sha(provider),
  "work-runner.mjs":sha(work),
}));
