import {z} from "zod";
import {walkPaint} from "./spatial-constraints.ts";
import {axes as surfaceAxes,surfaceGap} from "./contour-contact.ts";

type Box=[number,number,number,number];
export type Solid=Parameters<typeof walkPaint>[0] & {
  id:string;box:Box;boxes:Box[];turn?:unknown;to?:Box;centers?:number[][];
  follow?:string;
};
const ref=z.string().regex(/^[a-zA-Z][\w-]{0,17}$/);
const pair=z.strictObject({actor:ref,target:ref});
const percent=z.number().min(0).max(100);
const bound=pair.extend({margin:z.number().min(0).max(240).optional()});
export const relations=z.array(z.discriminatedUnion("kind",[
  pair.extend({kind:z.literal("surface"),side:z.enum(["top","bottom","left","right"]),
    touch:z.array(z.number().int().min(1).max(6)).max(6).default([]),
    gaps:z.array(z.number().min(0).max(240)).min(3).max(6).optional()}),
  pair.extend({kind:z.literal("align"),axis:z.enum(["x","y"]),self:percent.optional(),at:percent.optional(),
    offsets:z.array(z.number().min(-480).max(480)).min(3).max(6).optional()}),
  bound.extend({kind:z.literal("inside")}),bound.extend({kind:z.literal("avoid")})
])).max(18);
export type Relation=z.infer<typeof relations>[number];

export const relationGuide=" Use rig.constraints for relationships across actors. For one axis use {kind:'align',actor:'child',target:'parent',axis:'x',self:50,at:50,offsets:[0,12,12,0]}. self and at are local percentages (default center). Optional signed world offsets, one per step. The other axis stays as drawn or follows another align. Aligned children have no other motion fields. Use {kind:'inside',actor:'child',target:'frame',margin:1} to keep a box inside another, or kind:'avoid' for boxes that must stay apart throughout. Use dock for touching faces. Use exact actor labels in steps. Describe only contacts and movements shown.";

export class RelationError extends Error{
  readonly feedback:string;
  constructor(feedback:string){super("Invalid spatial relationship");this.feedback=feedback;}
}

// All endpoint coordinates interpolate on the same monotone clock.
// Intersect the open intervals in which each separating inequality fails.
// This catches even a brief crossing between two non-overlapping cues.
export function sweptOverlap(a:Box,b:Box,nextA:Box,nextB:Box,margin=0){
  let lo=0,hi=1;
  for(const d of [0,1])for(const flip of [false,true]){
    const distance=(p:Box,q:Box)=>p[d]+p[d+2]+margin-q[d]-1e-7;
    const start=flip?distance(b,a):distance(a,b);
    const end=flip?distance(nextB,nextA):distance(nextA,nextB);
    if(start<=0 && end<=0)return false;
    if(start<=0)lo=Math.max(lo,start/(start-end));
    if(end<=0)hi=Math.min(hi,start/(start-end));
    if(lo>=hi)return false;
  }
  return true;
}

type Axis=0|1;
// The first silhouette defines the working surface. Highlights, handles
// and unused actor padding should never displace a requested crossing.
function span(body:Solid,d:Axis){
  let lo=Infinity,hi=-Infinity;
  walkPaint({parts:body.parts.slice(0,1)},(x,y,u,v)=>{
    lo=Math.min(lo,d?y:x,d?v:u);
    hi=Math.max(hi,d?y:x,d?v:u);
  });
  if(!(lo<hi))throw new RelationError("Draw a primary silhouette with positive extent for "+body.id+".");
  return [lo,hi];
}

// Resolve an explicit crossing using ordinary bindings so descendants
// inherit the correction. A linear span contains the full interpolated
// trajectory when it contains both endpoints on the shared clock.
export function crossing(bodies:Map<string,Solid>,rules:Relation[]){
  const bindings=rules.filter(r=>r.kind==="align");
  const pairs=bindings.flatMap(x=>x.axis==="x"?bindings.filter(y=>
    y.axis==="y" && x.actor===y.actor && x.target!==y.target).map(y=>[x,y]):[]);
  if(!pairs.length)throw new RelationError("Give the object at the intersection an x and a y align to distinct guides.");
  const anchored=new Map<Relation,Relation>();
  const checks:(()=>void)[]=[];
  for(const pair of pairs)for(const link of pair){
    const child=bodies.get(link.actor),guide=bodies.get(link.target);
    if(!child || !guide)throw new RelationError("Use existing ids for the intersection.");
    const d=link.axis==="x"?0:1,other=d===0?1:0;
    const mid=(body:Solid,axis:Axis)=>{const [l,h]=span(body,axis);return (l+h)/2;};
    anchored.set(link,{...link,self:mid(child,d),at:mid(guide,d),offsets:undefined});
    const [lo,hi]=span(guide,other),anchor=mid(child,other);
    // A near miss at an end stop can be repaired without changing the
    // stroke. Only extend a full-length, standalone rail along its long
    // axis. Compute one rigid correction for the entire sequence before
    // attachment, collision and containment checks.
    const driver=bodies.get(pair.find(r=>r!==link)!.target);
    if(driver && pairs.length===1 && lo===0 && hi===100 && !guide.follow &&
       !rules.some(r=>r.kind==="align" && [guide.id,driver.id].includes(r.actor)) &&
       guide.box[other+2]>=4*guide.box[d+2] &&
       guide.boxes.every(b=>b[other]===guide.boxes[0][other] && b[other+2]===guide.box[other+2])){
      const extent=guide.box[other+2],origin=guide.boxes[0][other];
      const at=mid(driver,other)/100;
      const stations=driver.boxes.map(b=>b[other]+b[other+2]*at-origin);
      const before=Math.max(0,2-Math.min(...stations)),after=Math.max(0,Math.max(...stations)+2-extent);
      if(before+after>0 && before+after<=extent*.1 && extent+before+after<=600){
        for(const b of new Set([guide.box,...guide.boxes])){
          b[other]-=before;
          b[other+2]+=before+after;
        }
      }
    }
    // A guide's rigid detail may have been placed at a later station
    // instead of at its initial centre. Reseat detached details on the
    // narrow axis only. Leave the longitudinal station and descendants
    // to the existing attachment graph. An unrelated offset is ambiguous.
    for(const detail of bodies.values()){
      if(detail.follow!==guide.id || detail===child)continue;
      const g=guide.boxes[0],b=detail.box;
      const [from,to]=span(guide,d),[a,z]=span(detail,d);
      const edge=(pct:number)=>g[d]+g[d+2]*pct/100;
      if(b[d]+b[d+2]*a/100<=edge(to) && b[d]+b[d+2]*z/100>=edge(from))continue;
      const station=b[other]+b[other+2]*mid(detail,other)/100;
      if(station<g[other]+g[other+2]*lo/100 || station>g[other]+g[other+2]*hi/100 ||
        b[other+2]>g[other+2]/2 || b[d+2]>g[d+2]*4)
        throw new RelationError("Place "+detail.id+" on its guide "+guide.id+" at the initial cue.");
      b[d]=edge((from+to)/2)-b[d+2]*(a+z)/200;
    }
    checks.push(()=>{
      for(const [k,r] of child.boxes.entries()){
        const g=guide.boxes[k],p=r[other]+r[other+2]*anchor/100;
        if(p<=g[other]+g[other+2]*lo/100 || p>=g[other]+g[other+2]*hi/100)
          throw new RelationError("Extend "+guide.id+" past "+child.id+" at cue "+(k+1)+" so the guides intersect.");
      }
    });
  }
  return {rules:rules.map(r=>anchored.get(r)??r),verify:()=>checks.forEach(check=>check()),
    follower:pairs[0][0].actor};
}
type Binding={target:Solid;self:number;at:number;offsets?:number[];inheritFrom?:number;
  fit?:{sign:number;gaps:number[];gap:ReturnType<typeof surfaceGap>}};
export function spatialSolver(bodies:Map<string,Solid>,rules:Relation[],count:number){
  const axes=[new Map<Solid,Binding>(),new Map<Solid,Binding>()];
  const checks:Exclude<Relation,{kind:"align"}>[]=[];
  const rigid=(b:Solid)=>!b.turn && b.boxes.every(r=>r[2]===b.box[2] && r[3]===b.box[3]) &&
    !b.parts.some(p=>"morph" in p && p.morph);
  function bind(body:Solid,axis:Axis,link:Binding){
    if(axes[axis].has(body) || (!link.fit && (body.centers || body.to)) || !rigid(body) || !rigid(link.target))
      throw new RelationError("Give "+body.id+" one rigid attachment per axis. Remove conflicting motion fields.");
    if(link.offsets && link.offsets.length!==count)
      throw new RelationError("Give "+body.id+" exactly "+count+" offsets, one per cue.");
    axes[axis].set(body,link);
  }
  for(const rule of rules){
    const body=bodies.get(rule.actor),target=bodies.get(rule.target);
    if(!body || !target || body===target || !rigid(body) || !rigid(target))
      throw new RelationError("Reference two distinct rigid actors in "+rule.kind+" ("+rule.actor+", "+rule.target+").");
    if(rule.kind==="align")bind(body,rule.axis==="x"?0:1,
      {target,self:rule.self??50,at:rule.at??50,offsets:rule.offsets});
    else {
      if(rule.kind==="surface" && rule.gaps){
        const {sign,n}=surfaceAxes(rule.side);
        if(rule.gaps.length!==count || rule.touch.some(k=>rule.gaps![k-1]!==0))
          throw new RelationError("Give "+body.id+" one gap per cue and zero on each touch cue.");
        bind(body,n,{target,self:0,at:0,fit:{sign,gaps:rule.gaps,gap:surfaceGap(body,target,rule.side)}});
      }
      checks.push(rule);
    }
  }
  function solve(){
    // A contact coordinate depends on both tangential positions, even
    // when the other body is itself driven by a different attachment.
    const visiting=new Set<Binding>(),done=new Set<Binding>();
    function resolve(body:Solid,d:Axis){
        const link=axes[d].get(body);
        if(!link || done.has(link))return;
        if(visiting.has(link))throw Error("Cyclic attachment");
        visiting.add(link);
        resolve(link.target,d);
        const fit=link.fit;
        if(fit){
          const tangent=d===0?1:0;
          resolve(body,tangent);
          resolve(link.target,tangent);
        }
        body.boxes.forEach((r,k)=>{
          const other=link.target.boxes[k];
          if(fit){
            const separation=fit.gap(k);
            if(!Number.isFinite(separation))
              throw new RelationError("Keep "+body.id+" over "+link.target.id+" at cue "+(k+1)+".");
            r[d]+=fit.sign*(separation-fit.gaps[k]);
          }else r[d]=link.inheritFrom===undefined?
            other[d]+(other[d+2]*link.at-r[d+2]*link.self)/100+(link.offsets?.[k]??0):
            link.inheritFrom+other[d]-link.target.boxes[0][d];
          if(!Number.isFinite(r[d]) || r[d]<-480 || r[d]>960)throw Error("Invalid attachment");
        });
        visiting.delete(link);done.add(link);
    }
    for(const d of [0,1] as const)for(const body of axes[d].keys())resolve(body,d);
    for(const rule of checks){
      const a=bodies.get(rule.actor)!,b=bodies.get(rule.target)!;
      if(rule.kind==="surface"){
        if(rule.touch.some(cue=>cue>count))throw new RelationError("Use one-based contact cues within the sequence.");
        const gap=surfaceGap(a,b,rule.side);
        for(let k=0;k<count;k++){
          const continuous=k>0 && rule.gaps?.[k-1]===0 && rule.gaps[k]===0;
          const separation=gap(Math.max(0,k-1),k,continuous);
          if(continuous && !Number.isFinite(separation))
            throw new RelationError(a.id+" loses contact with "+b.id+" before cue "+(k+1)+". Match the path to the support.");
          if(separation<-.025)
            throw new RelationError(a.id+" penetrates "+b.id+" approaching cue "+(k+1)+". Lift clear before sliding.");
          if(rule.gaps && Math.abs(gap(k)-rule.gaps[k])>.025)
            throw new RelationError("Check the requested gap on "+a.id+" at cue "+(k+1)+".");
          if(rule.touch.includes(k+1) && gap(k)>.025)
            throw new RelationError(a.id+" misses "+b.id+" at cue "+(k+1)+". Bring filled surfaces together.");
        }
        continue;
      }
      const m=rule.margin??0;
      for(let k=0;k<count;k++){
        const p=a.boxes[k],q=b.boxes[k],prev=Math.max(0,k-1);
        const invalid=rule.kind==="inside"?
          [0,1].some(d=>p[d]<q[d]+m-1e-7 || p[d]+p[d+2]>q[d]+q[d+2]-m+1e-7):
          sweptOverlap(a.boxes[prev],b.boxes[prev],p,q,m);
        if(invalid)throw new RelationError("Cue "+(k+1)+" violates "+rule.kind+" between "+a.id+" and "+b.id+
          ". Adjust their boxes or path through the cue. Preserve the relationship.");
      }
    }
  }
  return {bind,solve};
}
