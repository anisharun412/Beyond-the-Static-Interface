// Local inspection of explicitly exported Studio scenes. No database or
// provider access. Keep the unlabelled review frames outside version control.
import {mkdirSync,mkdtempSync,readFileSync,statSync} from "node:fs";
import {join} from "node:path";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {checkStudio} from "@ls/catalog";

const files=process.argv.slice(2);
if(!files.length)throw Error("Supply one or more exported Studio JSON files.");
const scenes=files.map(path=>{
  if(statSync(path).size>128*1024)throw Error("Expected a single Studio scene.");
  const result=checkStudio(JSON.parse(readFileSync(path,"utf8").replace(/^\uFEFF/,"")));
  if("error" in result)throw Error(result.error);
  if(!result.data.frames.every(f=>f.some(m=>m[1].startsWith("story-"))))
    throw Error("Expected a storyboard with independently addressable parts.");
  return result.data;
});
mkdirSync("target",{recursive:true});
const folder=mkdtempSync(join("target","story-review-"));
const script=await build({write:false,bundle:true,jsx:"automatic",platform:"browser",outdir:"out",
  stdin:{loader:"tsx",resolveDir:process.cwd(),contents:`
    import {createRoot} from "react-dom/client";
    import {StudioView} from "./apps/desktop/src/AuthoredView";
    import {flushSync} from "react-dom";
    const root=createRoot(document.getElementById("root"));
    window.render=(s,i,p)=>flushSync(()=>root.render(
      <StudioView scene={s} index={i} time={1} progress={p} interactive hold={()=>{}}/>));
  `}});

function sample({scene,index}){
  document.body.style.background=scene.background;
  const samples={};
  for(let k=0;k<=48;k++){
    window.render(scene,index,k/48);
    for(const node of document.querySelectorAll('[data-region^="cue-'+index+'-story-"]')){
      if(Number(getComputedStyle(node).opacity)<.4)continue;
      const key=node.dataset.region.slice(("cue-"+index+"-").length);
      const shape=node.querySelector("path,circle,rect");
      if(!shape)continue;
      // The parent carries a camera or a rigid rotation with the camera
      // baked in. Measure translation inside that group, angle outside it.
      const world=shape.getScreenCTM();
      const local=node.parentElement.getScreenCTM().inverse().multiply(world);
      const b=shape.getBBox();
      const center=new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(local);
      (samples[key]??=[]).push([center.x,center.y,Math.atan2(world.b,world.a)]);
    }
  }
  window.render(scene,index,8/12);
  const result=[];
  for(const [id,values] of Object.entries(samples)){
    const span=axis=>{
      const v=values.map(p=>p[axis]);
      return Math.round(100*(Math.max(...v)-Math.min(...v)))/100;
    };
    let radians=0;
    for(let j=1;j<values.length;j++){
      const delta=values[j][2]-values[j-1][2];
      radians+=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)));
    }
    result.push({id,samples:values.length,dx:span(0),dy:span(1),degrees:Math.round(radians*180/Math.PI)});
  }
  return result;
}

const browser=await chromium.launch({channel:"msedge",headless:true});
try{
  const page=await browser.newPage({viewport:{width:720,height:360}});
  await page.route("**/*",r=>r.abort());
  await page.setContent('<style>body{margin:0}svg.authored-view{display:block;width:720px;height:360px}text{visibility:hidden}</style><div id="root"></div>');
  for(const file of script.outputFiles)if(file.path.endsWith(".js"))await page.addScriptTag({content:file.text});
  console.log(folder);
  for(const [n,scene] of scenes.entries()){
    for(const index of scene.frames.keys()){
      const rows=await page.evaluate(sample,{scene,index});
      if(!rows.length)throw Error("No visible geometry to inspect.");
      const frame=(n+1)+"-"+(index+1);
      console.log(frame,JSON.stringify(rows.filter(r=>r.dx || r.dy || r.degrees)));
      await page.screenshot({path:join(folder,frame+".png")});
    }
  }
}finally{await browser.close();}
