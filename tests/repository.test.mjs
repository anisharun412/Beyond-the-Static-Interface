import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const json = (file) => JSON.parse(readFileSync(path.join(root, file), "utf8"));

// Each row lists allowed direct workspace dependencies, including type-only imports.
const allowed = {
  desktop: ["protocol", "core", "presentation", "choreography", "catalog", "layout-worker", "component-guest"],
  protocol: [],
  core: ["protocol"],
  "data-plane": ["protocol", "core"],
  layout: ["core", "protocol"],
  choreography: ["core", "protocol"],
  presentation: ["core", "protocol", "catalog", "choreography"],
  catalog: ["protocol"],
  "layout-worker": ["layout", "protocol"],
  "component-guest": ["catalog", "protocol"],
  simulation: [],
  "scene-controller": ["core", "protocol", "catalog", "layout", "choreography", "data-plane", "simulation"],
  "agent-runtime": ["protocol", "component-guest", "simulation"],
  actuator: ["protocol"],
  evaluation: [],
  "component-author": ["catalog", "protocol", "component-guest"],
};

function workspacePaths() {
  return json("package.json").workspaces.flatMap((pattern) => {
    if (!pattern.endsWith("/*")) return [pattern];
    const group = pattern.slice(0, -2);
    return readdirSync(path.join(root, group), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => group + "/" + entry.name);
  });
}

function checkDependency(owner, dependency) {
  if (!dependency.startsWith("@ls/")) return;
  const target = dependency.split("/")[1];
  assert.ok(allowed[owner].includes(target), owner + " cannot import " + dependency);
}

for (const directory of workspacePaths()) {
  test(directory + " respects its package boundary", () => {
    const manifest = json(directory + "/package.json");
    const owner = manifest.name.slice("@ls/".length);
    assert.ok(Object.hasOwn(allowed, owner), "Unmapped workspace: " + directory);
    const dependencies = { ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies, ...manifest.optionalDependencies };
    Object.keys(dependencies).forEach((dependency) => checkDependency(owner, dependency));
    const src = path.join(root, directory, "src");
    for (const file of readdirSync(src, { recursive: true })) {
      if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
      const absoluteFile = path.join(src, file);
      const imports = ts.preProcessFile(readFileSync(absoluteFile, "utf8"), true, true).importedFiles;
      for (const { fileName } of imports) {
        checkDependency(owner, fileName);
        if (fileName.startsWith("@ls/")) {
          assert.ok(Object.hasOwn(dependencies, fileName.split("/").slice(0, 2).join("/")), "Declare " + fileName + " in " + manifest.name);
        }
        if (fileName.startsWith(".")) {
          const relative = path.relative(src, path.resolve(path.dirname(absoluteFile), fileName));
          assert.ok(!relative.startsWith(".." + path.sep) && relative !== "..", "Cross-package relative import: " + fileName);
        }
      }
    }
  });
}

test("the shell bundles the Vite output and loads the declared local window capability", () => {
  const base = "apps/desktop/src-tauri/";
  const config = json(base + "tauri.conf.json");
  const capability = json(base + "capabilities/desktop-shell.json");
  assert.equal(path.resolve(root, base, config.build.frontendDist), path.join(root, "apps/desktop/dist"));
  assert.deepEqual(config.app.security.capabilities, [capability.identifier]);
  assert.deepEqual(capability.windows, config.app.windows.map((window) => window.label));
  assert.deepEqual(capability.permissions, []);
});
