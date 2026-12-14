// Generate a self-contained, opt-in review page with no profile or network access.
import {build} from "esbuild";
import {mkdir,writeFile} from "node:fs/promises";
import {createCatalog} from "@ls/catalog";
import {circuit} from "../apps/desktop/src/circuitSample.ts";

const catalog=await createCatalog(..."abcdefgh".split("").map(c=>c.charCodeAt(0).toString(16).repeat(32)));
const {stage}=catalog.resolve(catalog.performanceRef,circuit);
// Keep the participant labels, facts and captions constant. The legacy
// renderer has no state chips, so give both versions the same written key.
const baseline={title:stage.title,actors:stage.actors.map(({id,label})=>({id,label})),
  cues:stage.cues.map(({caption,routes})=>({caption,rows:[["s","a","b"],["p","c","d"]],
    routes:routes.map(({from,to})=>({from,to}))}))};
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
  import {createRoot} from "react-dom/client";
  import {useState} from "react";
  import {LiveStage} from "./apps/desktop/src/LiveStage";
  const versions={sequential:${JSON.stringify(baseline)},coordinated:${JSON.stringify(stage)}};
  const order=Object.keys(versions);
  if(crypto.getRandomValues(new Uint8Array(1))[0]%2)order.reverse();
  function Review(){
    const [index,select]=useState(0);
    const [seen,mark]=useState(false);
    const [download,save]=useState("");
    return <>
      <header><strong>DyUI · Motion review</strong>
        {order.map((name,i)=><button key={name} aria-pressed={i===index} onClick={()=>{select(i);if(i===1)mark(true)}}>Version {i?"B":"A"}</button>)}
      </header>
      <main><LiveStage key={index} stage={versions[order[index]]} interactive/></main>
      <form onChange={()=>save("")} onSubmit={e=>{
        e.preventDefault();
        const record={schema:1,scenario:"circuits",order,...Object.fromEntries(new FormData(e.currentTarget))};
        save("data:application/json;charset=utf-8,"+encodeURIComponent(JSON.stringify(record,null,2)));
      }}>
        <p>Both circuits start lit. Bulb A fails open in each. Only parallel bulb B stays lit.</p>
        <label>Which version helps you explain why?
          <select name="preference" required defaultValue=""><option value="" disabled>Choose</option>
            <option>A</option><option>B</option><option>Tie</option><option>Neither</option></select></label>
        <label>Main reason
          <select name="reason" required defaultValue=""><option value="" disabled>Choose</option>
            {["Accuracy","Order of events","Visual clarity","Pacing","Interaction","Other"].map(r=><option key={r}>{r}</option>)}</select></label>
        <button disabled={!seen}>Prepare feedback</button>
        {download && <a download="motion-review.json" href={download}>Save JSON locally</a>}
        <p>View both versions first. No identifying details are collected. No feedback leaves this device.</p>
      </form>
    </>;
  }
  createRoot(document.getElementById("review")).render(<Review/>);
`},jsx:"automatic",bundle:true,write:false,outdir:"out",minify:true,define:{"process.env.NODE_ENV":'"production"'}});
const get=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
await mkdir("target/performance",{recursive:true});
await writeFile("target/performance/review.html",`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'">
<title>DyUI motion review</title><style>${get(".css")}
body{margin:0;background:#f2f4f6;color:#152834;font:16px system-ui}
#review{max-width:1100px;margin:auto;padding:16px}header{display:flex;align-items:center;gap:8px;margin-bottom:12px}
strong{margin-right:auto}main{height:clamp(530px,65vh,740px);background:#fff;border-radius:16px;overflow:hidden}
button,select{color:inherit;padding:8px 12px;margin:3px;border:1px solid #bbcacc;border-radius:8px;background:white;font:inherit}
button:disabled{opacity:.55}button[aria-pressed=true],form button{color:white;background:#086d68}
.stage-actor{margin:0;border:0;padding:0;background:none}.stage-controls button{background:transparent;margin:0;border:0}
label{margin-right:16px}p:last-child{font-size:14px;color:#475868}a{color:#03605d}
</style><div id="review"></div><script>${get(".js").replaceAll("</script","<\\/script")}</script></html>`);
console.log("Open target/performance/review.html to compare the two renderers offline.");
