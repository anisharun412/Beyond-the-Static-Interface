import {build} from "esbuild";
import {writeFile,mkdir} from "node:fs/promises";
import {compileCue} from "@ls/choreography";
import {tasks,stimulus,duration} from "./evaluation/src/interruption.ts";
import {routeAlternatives} from "../services/scene-controller/src/alternatives.ts";

// Freeze only synthetic, locally validated stimuli into the offline page.
const pairs=tasks.map((_,i)=>routeAlternatives(stimulus(i).pair,3,6));
const trace=compileCue({caption:"",seconds:duration/1000,routes:[{from:"x",to:"y"}]}).traces[0];
async function buildPage(entry,filename,title){
  const bundle=await build({entryPoints:["tools/evaluation/src/"+entry],jsx:"automatic",minify:true,
    define:{TRACE:JSON.stringify(trace),STIMULI:JSON.stringify(pairs),"process.env.NODE_ENV":'"production"'},
    bundle:true,write:false,outdir:"out"});
  const code=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'">'+
    '<title>DyUI · '+title+'</title><style>'+code(".css")+'</style><body><div id="pilot"></div><script>'+
    code(".js").replace(/<\/script/gi,"<\\/script")+'</script></body></html>';
  await mkdir("target",{recursive:true});
  await writeFile("target/"+filename,html);
}
await buildPage("pilot.tsx","interruption-pilot.html","Continuity pilot");
await buildPage("results.jsx","pilot-results.html","Pilot results");
console.log("Participant page: target/interruption-pilot.html. Researcher page: target/pilot-results.html. Both run offline.");
