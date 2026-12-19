// Run from the project root using node --experimental-strip-types Research-Article/evidence/evaluate.mjs
import {resolveTrace,traceRegions} from "../../packages/catalog/src/trace.ts";
import {sampleDrawing} from "../../packages/choreography/src/studio.ts";
import {checkStudio} from "../../packages/catalog/src/studio.ts";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {isDeepStrictEqual as same} from "node:util";

const results={};
for(const kind of ["two_sum","binary_search","max_subarray"])
  results[kind]={cases:0,frames:0,wrong:0,missingLine:0,duplicateRegions:0};
function verify(program,oracle){
  const r=results[program.kind];
  r.cases++;
  const stage=resolveTrace({title:"Test",program});
  if(!stage){r.wrong++;return;}
  const {frames,code}=stage.trace;
  r.frames+=frames.length;
  if(!oracle(frames.at(-1)))r.wrong++;
  const ids=traceRegions(stage).map(r=>r.id);
  const unique=new Set(ids);
  if(ids.length!==unique.size)r.duplicateRegions++;
  frames.forEach((f,i)=>{
    if(!code[f.line-1] || !unique.has("cue-"+i+"-line"+f.line))r.missingLine++;
  });
}
const sum=a=>a.reduce((s,x)=>s+x,0);
function visit(values){
  if(values.length){
    const sums=[];
    for(let i=0;i<values.length;i++)for(let j=i+1;j<=values.length;j++)sums.push(sum(values.slice(i,j)));
    const best=Math.max(...sums);
    verify({kind:"max_subarray",values},f=>f.match?.length>0 &&
      f.match.every((j,i)=>j===f.match[0]+i && j>=0 && j<values.length) &&
      sum(f.match.map(j=>values[j]))===best && f.variables.find(v=>v.name==="best")?.value===String(best));
    for(let target=-4;target<=4;target++){
      const pairs=[];
      for(let i=0;i<values.length;i++)for(let j=i+1;j<values.length;j++)
        if(values[i]+values[j]===target)pairs.push([i,j]);
      verify({kind:"two_sum",values,target},f=>pairs.length?pairs.some(p=>same(p,f.match)):!f.match && f.line===7);
      if(values.every((x,i)=>!i || x>=values[i-1]))
        verify({kind:"binary_search",values,target},f=>values.includes(target)?
          f.match?.length===1 && values[f.match[0]]===target:!f.match && f.line===7);
    }
  }
  if(values.length<5)for(let i=-2;i<=2;i++)visit([...values,i]);
}
visit([]);
for(const file of ["studio-live.json","rotor-live.json"]){
  const scene=JSON.parse(readFileSync(new URL(file,import.meta.url)));
  assert.ok(checkStudio(scene).data);
  const {frames}=scene;
  const r=results[file]={counts:frames.map(f=>f.length),shared:0,indexMatches:0,rotatedMatches:0,checks:0,errors:0,swaps:0,accepted:0,duplicatesRejected:0};
  for(let j=1;j<frames.length;j++){
    const left=frames[j-1],right=frames[j],rotated=[...left.slice(1),left[0]];
    const labels=right.filter(m=>m[0]==="text" && left.some(p=>p[1]===m[1] && p[4]===m[4]));
    for(const [i,a] of labels.entries())for(const b of labels.slice(i+1)){
      if(a[4]===b[4])continue;
      const mutated=structuredClone(scene);
      const x=mutated.frames[j][right.indexOf(a)],y=mutated.frames[j][right.indexOf(b)];
      r.swaps++;
      x[1]=b[1];
      if(checkStudio(mutated).error)r.duplicatesRejected++;
      y[1]=a[1];
      if(checkStudio(mutated).data)r.accepted++;
    }
    for(const [i,m] of right.entries()){
      if(!left.some(a=>a[1]===m[1]))continue;
      r.shared++;
      if(left[i]?.[1]===m[1])r.indexMatches++;
      if(rotated[i]?.[1]===m[1])r.rotatedMatches++;
    }
    const project=(frame,t)=>sampleDrawing(frame,right,t).filter(l=>!l.departing);
    for(let k=0;k<=100;k++){
      r.checks++;
      if(!same(project(left,k/100),project(rotated,k/100)))r.errors++;
    }
    assert.deepEqual(project(left,1).map(l=>l.mark),right);
  }
}
console.log(JSON.stringify(results,null,2));
