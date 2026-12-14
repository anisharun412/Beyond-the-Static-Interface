// Offline geometry comparison. No wall-clock or user-study claims.
import { easeInOut } from "motion";
import { crossing } from "@ls/choreography";
import { focusSwap } from "./focus-swap.mjs";

function poseAt(t,ms,mode) {
  if(mode==="instant") return t.to;
  const fixed=mode==="fixed";
  const path=fixed?[t.from,t.to]:t.route??[t.from,t.to];
  const duration=fixed?500:t.duration;
  const fraction=duration?Math.min(1,Math.max(0,(ms-(fixed?0:t.start))/duration)):1;
  const position=fraction*(path.length-1);
  const i=Math.min(path.length-2,Math.floor(position));
  const p=easeInOut(position-i);
  return Object.fromEntries(["x","y","w","h","opacity"].map(k=>[k,path[i][k]+(path[i+1][k]-path[i][k])*p]));
}

const rows=[];
for(const [w,h] of [[1440,900],[1024,768],[768,1024]]) {
  const plan=await focusSwap(false,w,h);
  for(const mode of ["instant","fixed","compiled"]){
    const duration=mode==="instant"?0:mode==="fixed"?500:plan.duration;
    // Keep this comparison limited to synchronized tracks or stationary objects.
    for(const t of plan.tracks)if(!t.route && ["x","y","w","h"].some(k=>t.from[k]!==t.to[k]))
      throw new Error("Probe needs spring sampling for "+t.item.id);
    let overlap=0,hidden=0;
    const frames=Math.ceil(duration*60/1000);
    for(let i=0;i<=frames;i++){
      const poses=plan.tracks.map(t=>poseAt(t,Math.min(duration,i*1000/60),mode));
      const visible=poses.filter(p=>p.opacity>.001);
      if(visible.length<poses.length)hidden++;
      if(visible.some((a,j)=>visible.slice(0,j).some(b=>crossing(a,a,b,b))))overlap++;
    }
    rows.push({screen:w+"x"+h,mode,duration,samples:frames+1,overlap,hidden});
  }
}
console.table(rows);
if(rows.some(r=>r.mode==="compiled" && r.overlap))process.exitCode=1;
