import {sequenceIssue,type Evidence} from "./sequence-review.ts";
import type {Mark,Studio} from "@ls/catalog";
import {sampleMotion,sampleStudio} from "@ls/choreography";
import {walkPaint} from "./spatial-constraints.ts";
import {extent} from "./film-composition.ts";

type Subject="rotor"|"emitter"|undefined;
export function subjectOf(text:string):Subject{
  if(/\b(?:brake (?:dis[ck]|rotor)|disc brake|flywheel|circular plate|rotor dis[ck])s?\b/i.test(text))return "rotor";
  if(/\b(?:indicator|led|bulb|lamp|beacon)s?\b/i.test(text) && /\b(?:light|brightness|glow|intensity|phosphor|luminance)\b/i.test(text))return "emitter";
}

// Sample the opaque illustration plane at half resolution. Use the player's
// interpolation and camera, excluding text, trace and instrument overlays.
const width=240,height=120;
const rgb=(hex:string)=>parseInt(hex.length===4?hex.slice(1).replace(/./g,c=>c+c):hex.slice(1),16);
const contrast=(a:number,b:number)=>Math.max(Math.abs((a&255)-(b&255)),
  Math.abs((a>>8&255)-(b>>8&255)),Math.abs((a>>16)-(b>>16)));
type Edge=[number,number,number,number];
function segments(mark:Extract<Mark,["path"|"line",...unknown[]]>):Edge[]{
  if(mark[0]==="line")return [[mark[2],mark[3],mark[4],mark[5]]];
  const start=Array.from(mark[2].matchAll(/([MLCQZ])([^MLCQZ]*)/g),([,verb,args])=>({
    verb,values:args.match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)?.map(Number)??[]
  }));
  const edges:Edge[]=[];
  walkPaint({parts:[{start,stroke:mark[4]}]},(x,y,u,v)=>edges.push([x,y,u,v]));
  return edges;
}

function paint(scene:Studio,index:number,t:number,checkRoles=false){
  const paper=rgb(scene.background);
  const pixels=new Uint32Array(width*height).fill(paper);
  const owners=new Uint8Array(pixels.length);
  const anchor=checkRoles?new Uint8Array(pixels.length):undefined;
  const distinct=new Uint8Array(pixels.length);
  const marks:Mark[]=[];
  const camera=scene.tracks?.find(g=>g.frame===index && "members" in g);
  let dx=0,dy=0,k=1;
  if(camera && "members" in camera){
    const [x,y,,scale]=sampleMotion(camera.points,t);
    k=scale;
    dx=x+camera.pivot[0]*(1-k);
    dy=y+camera.pivot[1]*(1-k);
  }
  for(const {mark:m,opacity} of sampleStudio(scene.frames,index,t)){
    if(m[0]==="text" || !m[1].startsWith("art-") || opacity<.5)continue;
    const id=marks.push(m),b=extent(m);
    const color=rgb(m[0]==="path"?m[3]:m[0]==="circle"?m[5]:m[6]);
    const left=Math.max(0,Math.floor((b.left*k+dx)/2)),right=Math.min(width,(b.right*k+dx)/2);
    const edges=m[0]==="path" || m[0]==="line"?segments(m):[];
    const r=(m[0]==="line"?m[7]:m[0]==="path"?m[4]:0)/2;
    for(let j=Math.max(0,Math.floor((b.top*k+dy)/2));j<Math.min(height,(b.bottom*k+dy)/2);j++){
      const y=(2*j+1-dy)/k;
      const row=edges.filter(([,v,,w])=>y>=Math.min(v,w)-r && y<=Math.max(v,w)+r);
      for(let i=left;i<right;i++){
        const x=(2*i+1-dx)/k;
        if(m[0]==="circle"){
          if((x-m[2])**2+(y-m[3])**2>m[4]**2)continue;
        }else if(m[0]==="rect"){
          const rx=Math.min(m[7],m[4]/2),ry=Math.min(m[7],m[5]/2);
          const a=Math.max(m[2]+rx-x,x-m[2]-m[4]+rx,0),b=Math.max(m[3]+ry-y,y-m[3]-m[5]+ry,0);
          if(rx && ry?(a/rx)**2+(b/ry)**2>1:a+b>0)continue;
        }else{
          let winding=0;
          for(const [a,b,c,d] of row){
            if(!r){
              if((b>y)!==(d>y) && a+(c-a)*(y-b)/(d-b)>x)winding+=d>b?1:-1;
            }else{
              const u=c-a,v=d-b;
              const q=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)));
              if((x-a-q*u)**2+(y-b-q*v)**2<=r*r){winding=1;break;}
            }
          }
          if(!winding)continue;
        }
        const pos=j*width+i;
        if(anchor && m[1].startsWith("art-anchor_"))anchor[pos]=1;
        distinct[pos]=contrast(pixels[pos],color);
        pixels[pos]=color;
        owners[pos]=id;
      }
    }
  }
  const visible=marks.map(()=>0);
  for(let i=0;i<pixels.length;i++)if(owners[i] && distinct[i]>=20)visible[owners[i]-1]++;
  return {pixels,owners,marks,visible,anchor};
}

// Projected relation test. Keep the anchor stencil before the active material
// is painted, and check against only the parts still visible in the result.
function matchesPlan(plan:NonNullable<Evidence["plan"]>,frame:ReturnType<typeof paint>,opening:boolean){
  const {marks,owners,visible,anchor}=frame;
  if(!anchor)return false;
  const roles=marks.map(m=>m[1].startsWith("art-active_")?1:m[1].startsWith("art-anchor_")?2:0);
  for(const role of [1,2]){
    if(visible.reduce((sum,count,j)=>sum+(roles[j]===role?count:0),0)<12)return false;
  }
  let active=0,inside=0,near=0,left=width,right=0,top=height,bottom=0;
  for(let p=0;p<owners.length;p++){
    const role=roles[owners[p]-1];
    if(!role)continue;
    const x=p%width,y=Math.floor(p/width);
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    if(role!==1)continue;
    active++;
    inside+=anchor[p];
    if((x && roles[owners[p-1]-1]===2) || (x+1<width && roles[owners[p+1]-1]===2) ||
       roles[owners[p-width]-1]===2 || roles[owners[p+width]-1]===2)near++;
  }
  const aspect=Math.max(right-left+1,bottom-top+1)/Math.min(right-left+1,bottom-top+1);
  if(opening && ((plan.profile==="long" && aspect<2.8) || (plan.profile==="compact" && aspect>2.5)))return false;
  if(plan.relation==="inside")return inside>=active*.9;
  if(plan.relation==="touching")return near>0;
  return inside<=active*.1 && (plan.relation!=="separate" || near===0);
}

function proxyBars(marks:Mark[]){
  const bars=marks.filter(m=>m[0]==="rect" && m[5]>m[4] && m[4]>=7);
  return bars.some(a=>a[0]==="rect" && bars.filter(b=>b[0]==="rect" &&
    Math.abs(a[3]+a[5]-b[3]-b[5])<=3 && Math.abs(a[4]-b[4])<=3 &&
    Math.abs(a[2]-b[2])>=a[4] && Math.abs(a[5]-b[5])>5).length>=2);
}

// A bank of fins resembles a bar chart until the supporting plate and
// repeated contact edges are accounted for. Use only exposed parts.
function finBank(marks:Mark[],visible:number[]){
  for(const [j,plate] of marks.entries()){
    if(plate[0]!=="rect" || plate[4]<3*plate[5] || plate[5]<4 || visible[j]<30)continue;
    const ribs=marks.filter((m,i)=>m[0]==="rect" && m[5]>m[4] && m[5]>=14 &&
      m[2]>=plate[2]-1 && m[2]+m[4]<=plate[2]+plate[4]+1 &&
      Math.abs(m[3]+m[5]-plate[3])<=1 && visible[i]>=10);
    const span=new Set([plate[1]]);
    let edge=-1;
    for(const rib of ribs.sort((a,b)=>Number(a[2])-Number(b[2]))){
      if(rib[0]!=="rect" || rib[2]<=edge)continue;
      span.add(rib[1]);
      edge=rib[2]+rib[4];
    }
    if(span.size>=4)return span;
  }
}

export function reviewPaint(scene:Studio,subject?:Subject,finned=false,evidence?:Evidence){
  const samples=[];
  // Check exposure by signal, not by mark. Several fragments can form
  // one working surface, and a pulse can legitimately shrink to zero.
  const surfaces=new Map<string,Set<string>>();
  if(evidence)for(const layer of evidence.layers)for(const [j,part] of layer.parts.entries()){
    const signal=part.signal??layer.signal;
    if(!signal || part.kind==="pulse" || !evidence.frames.some(f=>f[signal]!==evidence.frames[0][signal]))continue;
    if(!surfaces.has(signal))surfaces.set(signal,new Set());
    surfaces.get(signal)!.add("art-"+layer.id+"_"+j);
  }
  let initial:Uint32Array|undefined,changed=false;
  for(let i=0;i<scene.frames.length;i++){
    for(const t of !i?[1]:surfaces.size?[.25,.5,.75,1]:[.5,1]){
      const rendered=paint(scene,i,t,!!evidence?.plan);
      const {marks,visible,pixels,owners}=rendered;
      if(evidence?.plan && !matchesPlan(evidence.plan,rendered,i===0))return "subject";
      if(evidence){
        // Same-color surfaces can merge at a cue. Count their actual
        // footprint here and require contrast in the separate paint test.
        const footprint=marks.map(()=>0);
        for(const owner of owners)if(owner)footprint[owner-1]++;
        if(t===1)samples.push({marks,visible:footprint});
        // Ignore a subpixel sliver behind a large static housing. A
        // camera push or a bright unrelated trim cannot satisfy this.
        const area=footprint.reduce((sum,n)=>sum+n,0);
        for(const ids of surfaces.values()){
          const exposed=marks.reduce((n,m,j)=>n+(ids.has(m[1])?footprint[j]:0),0);
          if(exposed<Math.max(6,area*.008))return "covered";
        }
        if(evidence.plan && !marks.some((m,j)=>m[1].startsWith("art-active_") && footprint[j]>=6 &&
          [...surfaces.values()].some(ids=>ids.has(m[1]))))return "subject";
      }
      const exposed=marks.filter((_,j)=>visible[j]>=4);
      if(exposed.length<3)return "covered";
      if(visible.reduce((sum,n)=>sum+n,0)<250)return "sparse";
      if(subject && proxyBars(exposed))return "subject";
      const bank=finned?finBank(marks,visible):undefined;
      if(finned){
        if(!bank)return "subject";
        const bankArea=visible.reduce((sum,n,j)=>sum+(bank.has(marks[j][1])?n:0),0);
        if(bankArea<visible.reduce((sum,n)=>sum+n,0)*.18)return "sparse";
      }
      const faces=marks.map((m,j)=>m[0]==="circle" && m[4]>=28 && visible[j]>=110);
      if(subject==="rotor" && !faces.some(Boolean))return marks.some(m=>m[0]==="circle" && m[4]>=28)?"covered":"subject";
      // A halo, scanning line or moving trace beside a static housing
      // cannot substitute for an actual change on the luminous surface.
      const emitters=marks.map((m,j)=>visible[j]>=50 && (m[0]==="circle" && m[4]>=9 ||
        m[0]==="rect" && Math.min(m[4],m[5])>=18 || m[0]==="path" && !m[4]));
      if(subject==="emitter" && !emitters.some(Boolean))return "subject";
      // Camera travel alone must never pass as a change in the material.
      if(scene.tracks?.length || t!==1)continue;
      if(!initial){initial=pixels;continue;}
      let delta=0;
      for(let p=0;p<pixels.length;p++){
        if(subject==="rotor" && !faces[owners[p]-1])continue;
        if(bank && !bank.has(marks[owners[p]-1]?.[1]))continue;
        if(subject==="emitter" && !emitters[owners[p]-1])continue;
        if(contrast(initial[p],pixels[p])>=12)delta++;
      }
      if(delta>=24)changed=true;
    }
  }
  if(!scene.tracks?.length && !changed)return "covered";
  if(evidence)return sequenceIssue(samples,evidence);
}
