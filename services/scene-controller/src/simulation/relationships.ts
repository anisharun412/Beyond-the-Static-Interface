import {walkPaint} from "./spatial-constraints.ts";

type Box=[number,number,number,number];
type Point=[number,number];
type Side="left"|"right"|"top"|"bottom";
type Body=Parameters<typeof walkPaint>[0] & {
  id:string;box:Box;boxes:Box[];follow?:string;turn?:unknown;to?:Box;
  centers?:number[][];
  dock?:{target:string;side:Side;gaps:number[]};
};
type Joint={from:string;to:string;a:Point;b:Point;spring?:boolean};
const opposite={left:"right",right:"left",top:"bottom",bottom:"top"} as const;

// A support point on the outermost filled face. Prefer the middle of a
// continuous edge. Averaging disconnected edges could put the pin in air.
function face(body:Body,side:Side):Point{
  const axis=side==="left" || side==="right"?0:1;
  const sign=side==="left" || side==="top"?-1:1;
  let best=-Infinity,length=-1,port:Point|undefined;
  walkPaint(body,(x,y,u,v,stroke)=>{
    if(stroke)return;
    const a=[x,y],b=[u,v],span=Math.hypot(x-u,y-v);
    if(!span)return;
    const flat=a[axis]===b[axis];
    for(const p of [a,b]){
      const score=sign*p[axis],width=flat?span:0;
      if(score>best || (score===best && width>length)){
        best=score;length=width;
        port=flat?[(x+u)/2,(y+v)/2]:[p[0],p[1]];
      }
    }
  });
  if(!port)throw Error("Missing contact face");
  return port;
}

// Solve in dependency order, independently of paint order. Each child
// inherits its parent's translation, so interpolation preserves the stated
// clearance, including a zero gap over a moving hold.
export function relate(bodies:Map<string,Body>,joints:Joint[],steps:string[]){
  const visiting=new Set<string>(),done=new Set<string>();
  function visit(body:Body){
    const {id,follow,dock,box}=body;
    if(done.has(id) || !(follow || dock))return;
    if(visiting.has(id))throw Error("Cyclic attachment");
    visiting.add(id);
    const parent=bodies.get(follow??dock!.target);
    if(!parent || (follow && dock) || body.to || body.centers || body.turn || parent.turn ||
      parent.to && parent.to.slice(2).some((n,i)=>n!==parent.box[i+2]) ||
      [body,parent].some(b=>b.parts.some(p=>"morph" in p && p.morph)))
      throw Error("Invalid attachment");
    visit(parent);
    const [, ,w,h]=box;
    if(dock){
      const {side,gaps}=dock;
      if(gaps.length!==steps.length)throw Error("Invalid contact gaps");
      const a=face(parent,side),b=face(body,opposite[side]);
      const dx=side==="left"?-1:side==="right"?1:0;
      const dy=side==="top"?-1:side==="bottom"?1:0;
      body.boxes=parent.boxes.map(([x,y,u,v],i)=>[
        x+(u*a[0]-w*b[0])/100+gaps[i]*dx,y+(v*a[1]-h*b[1])/100+gaps[i]*dy,w,h]);
      for(const link of joints)if(link.spring){
        if(link.from===parent.id && link.to===id){link.a=a;link.b=b;}
        if(link.to===parent.id && link.from===id){link.a=b;link.b=a;}
      }
    }else{
      const [x,y]=parent.boxes[0];
      body.boxes=parent.boxes.map(([u,v])=>[box[0]+u-x,box[1]+v-y,w,h]);
    }
    if(body.boxes.some(([x,y])=>x< -480 || y< -480 || x>960 || y>960))throw Error("Invalid attachment");
    visiting.delete(id);
    done.add(id);
  }
  for(const body of bodies.values())visit(body);
}

export const opposedQuestion=(text:string)=>/\b(?:gripper|clamp|vise|vice|chuck)\b/i.test(text) &&
  /\b(?:opposing|opposed|parallel|two jaws)\b/i.test(text) && /\b(?:workpiece|object|part)\b/i.test(text);

export function checkOpposition(bodies:Map<string,Body>,steps:string[],release:boolean){
  const pairs=[...bodies.values()].flatMap(b=>b.dock?[b.dock]:[]);
  for(const a of pairs)for(const b of pairs){
    if(b.target!==a.target || b.side!==opposite[a.side])continue;
    const held=a.gaps.map((g,i)=>g===0 && b.gaps[i]===0);
    const open=(i:number)=>a.gaps[i]>1 && b.gaps[i]>1;
    const target=bodies.get(a.target)!;
    if(target.boxes.some(box=>box.some((v,k)=>v!==target.boxes[0][k])) ||
      !open(0) || !held.includes(true) || (release && !open(steps.length-1)))continue;
    for(const [i,line] of steps.entries()){
      if(open(i) && /\b(?:jaws|pads) (?:are |remain )?(?:fully closed|in contact|gripping|clamped)\b/i.test(line))
        steps[i]="The jaws are apart. There is clearance on both sides of the workpiece.";
      if(held[i] && /\b(?:jaws|pads) (?:are |remain )?(?:apart|open|clear of|separated)\b/i.test(line))
        steps[i]="Both jaws meet the workpiece on opposite sides.";
    }
    return;
  }
  throw Error("Missing opposed contact");
}
