import { newQuickJSWASMModule, newVariant, RELEASE_SYNC, getQuickJS, shouldInterruptAfterDeadline } from "quickjs-emscripten";

// A packaged worker runs from a private directory without node_modules.
declare const DYUI_QUICKJS:string;
const bytes = (v: string) => new TextEncoder().encode(v).byteLength;

// A new WASM guest for every rendering. No callbacks, module loader, network,
// DOM or file handles are installed. No guest handle survives a render.
export async function describeGuest(source: string, props: Record<string, string>, band: "field" | "focus") {
  const args = JSON.stringify({props, band});
  if (bytes(source) > 32768 || bytes(args) > 16384) throw new Error("Guest input limit");
  const engine = typeof DYUI_QUICKJS==="string"
    ? await newQuickJSWASMModule(newVariant(RELEASE_SYNC,{
      wasmBinary: Uint8Array.from(atob(DYUI_QUICKJS),c=>c.charCodeAt(0)).buffer,
    }))
    : await getQuickJS();
  const runtime = engine.newRuntime();
  try {
    runtime.setMemoryLimit(4 * 1024 * 1024);
    runtime.setMaxStackSize(128 * 1024);
    const context = runtime.newContext();
    try {
      const program = '"use strict"; delete globalThis.Date; delete Math.random; JSON.stringify((' +
        source + ')(JSON.parse(' + JSON.stringify(args) + ')))';
      // Charge the guest for evaluation only. WASM context setup can consume
      // the entire deadline on a busy machine before guest code can run.
      runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + 100));
      const outcome = context.evalCode(program, "component.js", { type: "global" });
      if (outcome.error) {
        outcome.error.dispose();
        throw new Error("Component evaluation failed or exceeded its budget");
      }
      const result = outcome.value.consume(value => {
        if (context.typeof(value) !== "string") throw new Error("Expected a declarative description");
        return context.getString(value);
      });
      if (bytes(result) > 16384) throw new Error("Guest output limit");
      return JSON.parse(result) as unknown;
    } finally { context.dispose(); }
  } finally { runtime.dispose(); }
}
