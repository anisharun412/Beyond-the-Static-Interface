import { readFile, writeFile, stat, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { register, render } from "./src/index.ts";
import { describeGuest } from "@ls/component-guest";

const [mode, file, propsFile, destination] = process.argv.slice(2);
if (!file || !propsFile || !destination || !["register","render"].includes(mode)) {
  throw new Error("Usage: component register definition.json props.json directory | component render artifact.json props.json focus|field");
}
async function load(path) {
  const info = await stat(path);
  if (!info.isFile() || info.size > 65536) throw new Error("Expected a JSON file up to 64 KiB");
  return JSON.parse(await readFile(path,"utf8"));
}
const props = await load(propsFile);
if (mode === "register") {
  const artifact = await register(await load(file), props, describeGuest);
  const path = join(destination, artifact.componentId + "." + artifact.version + ".json");
  await mkdir(destination,{recursive:true});
  await writeFile(path,JSON.stringify(artifact,null,2)+"\n",{flag:"wx"});
  console.log(path,artifact.hash);
} else {
  if (!["focus","field"].includes(destination)) throw new Error("Unknown detail level");
  console.log(JSON.stringify(await render(await load(file), props, destination, describeGuest)));
}
