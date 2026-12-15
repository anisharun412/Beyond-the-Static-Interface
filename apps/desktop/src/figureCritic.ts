import {partTree,validFigurePath,type Member} from "@ls/catalog";
import {compileMechanism,samplePart} from "@ls/choreography";

// Rasterize identity, never text, credentials or pixels from the user's desktop.
// Fully covered pixels have an exact palette entry. A curved palette prevents
// an antialiased mix of two neighboring IDs from impersonating a third.
const side=300;
const color=(i:number)=>`rgb(${(i+1)*16},${(i+1)**2},192)`;
function identity(r:number,g:number,b:number,a:number){
  const n=r/16;
  return a===255 && b===192 && n>0 && n<=12 && Number.isInteger(n) && g===n*n?n-1:-1;
}
type Finding={part:number;cover?:number;moving:boolean};

function validate(input:unknown):Member[]{
  if(!Array.isArray(input) || input.length<2 || input.length>12)
    throw Error("Provide 2 to 12 named drawing parts.");
  const ids=new Set<string>();
  for(const [i,p] of input.entries()){
    if(typeof p?.path!=="string" || p.path.length>768 || !validFigurePath(p.path))
      throw Error("Part "+(i+1)+" needs a path with absolute M L H V Q C Z commands and coordinates from 0 to 100.");
    if(typeof p.id!=="string" || !/^[a-zA-Z][a-zA-Z0-9_-]{0,23}$/.test(p.id) || ids.has(p.id))
      throw Error("Part "+(i+1)+" needs a unique letter-led ID up to 24 characters.");
    for(const link of [p.parent,p.after])if(link!==undefined && !ids.has(link))
      throw Error("Part "+(i+1)+" must name an earlier part for parent and after.");
    ids.add(p.id);
  }
  partTree(input);
  return input;
}

function inspect(parts:Member[]):Finding|undefined{
  const tree=partTree(parts);
  const paths=parts.map(p=>new Path2D(p.path));
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=side;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(!ctx)throw Error("Drawing preview unavailable.");
  const articulated=parts.some(p=>p.motion || p.parent || p.after);
  const track=articulated?compileMechanism([{id:"preview",rect:{x:0,y:0,w:side,h:side},
    figure:{designHash:"preview",design:{version:2,parts}}}])!.objects[0]:undefined;
  const [left,top,w,h]=(track?.viewBox??"-3 -3 106 106").split(" ").map(Number);
  const scale=side/Math.max(w,h);
  ctx.setTransform(scale,0,0,scale,(side-w*scale)/2-left*scale,(side-h*scale)/2-top*scale);
  ctx.lineCap="round";
  ctx.lineJoin="round";

  // A settled pose must stand on its own. During motion, ignore a brief
  // crossing. Require loss at consecutive samples before requesting repair.
  const times=new Set([0]);
  for(const p of track?.parts??[]){
    if(!["spin","reverse","swing","press","lift","pulse"].includes(p.motion))continue;
    for(let k=1;k<=8;k++)times.add(p.start+(p.end-p.start)*k/8);
  }
  const missingSince=new Map<number,number>();
  for(const time of [...times].sort((a,b)=>a-b)){
    const poses=track?.parts.map(p=>samplePart(p,time));
    const paint=(nodes:typeof tree,only?:number)=>{
      for(const {part,children} of nodes){
        const i=parts.indexOf(part),pose=poses?.[i];
        ctx.save();
        if(pose?.matrix)ctx.transform(...pose.matrix);
        if(only===undefined || i===only){
          ctx.fillStyle=ctx.strokeStyle=color(i);
          ctx.lineWidth=pose?.active?1.25:.8;
          ctx.fill(paths[i]);ctx.stroke(paths[i]);
        }
        paint(children,only);
        ctx.restore();
      }
    };
    const raster=(only?:number)=>{
      ctx.clearRect(left-w,top-h,w*3,h*3);
      paint(tree,only);
      return ctx.getImageData(0,0,side,side).data;
    };
    const frame=raster();
    const visible=new Uint32Array(parts.length);
    for(let k=0;k<frame.length;k+=4){
      const i=identity(frame[k],frame[k+1],frame[k+2],frame[k+3]);
      if(i>=0)visible[i]++;
    }
    for(let i=0;i<parts.length;i++){
      if(visible[i]>=(time===0?12:3)){
        missingSince.delete(i);
        continue;
      }
      if(!missingSince.has(i))missingSince.set(i,time);
      // Other tracks can contribute nearly coincident sample times.
      if(time && time-missingSince.get(i)!<100)continue;
      const alone=raster(i),covers=new Uint32Array(parts.length);
      let area=0;
      for(let k=0;k<alone.length;k+=4){
        if(alone[k+3]!==255)continue;
        area++;
        const other=identity(frame[k],frame[k+1],frame[k+2],frame[k+3]);
        if(other>=0 && other!==i)covers[other]++;
      }
      const most=Math.max(...covers);
      const cover=area>=12 && most>0?covers.indexOf(most):undefined;
      return {part:i,cover,moving:time!==0};
    }
  }
}

// Find the two branches below their nearest shared parent. Move the
// covering branch behind the hidden one, preserving all dependencies.
function reorder(parts:Member[],hidden:number,cover:number){
  const branch=(p:Member)=>{
    const path=[p];
    while(path[0].parent)path.unshift(parts.find(q=>q.id===path[0].parent)!);
    return path;
  };
  const a=branch(parts[hidden]),b=branch(parts[cover]);
  while(a.length && a[0]===b[0]){a.shift();b.shift();}
  if(!a.length || !b.length)return;
  const next=parts.filter(p=>p!==b[0]);
  next.splice(next.indexOf(a[0]),0,b[0]);
  const seen=new Set<string>();
  for(const p of next){
    if((p.parent && !seen.has(p.parent)) || (p.after && !seen.has(p.after)))return;
    seen.add(p.id);
  }
  return next;
}

export function reviewFigure(input:unknown,limit:number){
  const original=validate(input);
  let parts=original;
  const visited=new Set<string>();
  let originalIssue:Finding|undefined;
  for(let pass=0;;pass++){
    const order=parts.map(p=>original.indexOf(p));
    visited.add(order.join(","));
    const issue=inspect(parts);
    if(!issue)return {order,repairs:pass};
    originalIssue??=issue;
    const {part,cover}=issue;
    const next=cover!==undefined && pass<Math.min(2,limit)?reorder(parts,part,cover):undefined;
    if(next && !visited.has(next.map(p=>original.indexOf(p)).join(","))){
      parts=next;
      continue;
    }
    // The agent sees the original proposal, never our discarded alternatives.
    const name="Part "+(originalIssue.part+1);
    if(originalIssue.cover===undefined)throw Error(name+" is empty or too small. Enlarge its path and keep the moving group compact.");
    throw Error(name+" is hidden by part "+(originalIssue.cover+1)+(originalIssue.moving?" during motion. Separate their sweeps or stagger motion with after.":" at rest. Separate their silhouettes or resize the enclosing shape."));
  }
}
