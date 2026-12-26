import {walkPaint} from "./spatial-constraints.ts";
import {axes,type Side} from "./contour-contact.ts";
import {RelationError,type Solid} from "./scene-relations.ts";

export function asksRounded(text:string){
  return /\b(?:round(?:ed)?|ball|domed|hemispherical)[ -](?:end(?:ed)?[ -])?(?:pin|tip|nose|end|stylus|probe|plunger|follower)\b/i.test(text) &&
    !/\b(?:not|no|without|instead of) (?:a |the )?(?:rounded?|round|ball|domed|hemispherical)\b/i.test(text);
}

// Measure the front of the union of filled layers. A circular nose recedes
// quadratically near its apex. A wedge recedes linearly and a flat has
// zero rise. Test both flanks in physical units, independent of aspect ratio.
export function profile(body:Solid,side:Side){
  const {t,n,sign}=axes(side),w=body.box[t+2],h=body.box[n+2];
  let bottom=-Infinity,left=0,right=0,layer=-1;
  const edges:number[][]=[];
  for(const [i,p] of body.parts.entries())walkPaint({parts:[p]},(x,y,u,v,stroke)=>{
    if(stroke)return;
    const a=(t?y:x)*w/100,b=(n?y:x)*h/100*sign,c=(t?v:u)*w/100,d=(n?v:u)*h/100*sign;
    edges.push([a,b,c,d]);
    for(const [r,s] of [[a,b],[c,d]]){
      if(s>bottom){bottom=s;left=right=r;layer=i;}
      if(s===bottom){left=Math.min(left,r);right=Math.max(right,r);}
    }
  });
  if(layer<0)throw new RelationError("Give "+body.id+" a filled working tip.");
  const center=(left+right)/2,r=Math.min(center,w-center,h*.45);
  function rise(q:number){
    let front=-Infinity;
    for(const [a,b,c,d] of edges){
      if(q<Math.min(a,c) || q>Math.max(a,c))continue;
      front=Math.max(front,a===c?Math.max(b,d):b+(d-b)*(q-a)/(c-a));
    }
    return bottom-front;
  }
  const rounded=r>=1 && [-1,1].every(dir=>{
    const near=rise(center+dir*r*.16),far=rise(center+dir*r*.48);
    return near>.001*r && near<.06*r && far>=near*4.25 && far<.65*r;
  });
  return {rounded,center,r,layer,bottom};
}

type Painted=Omit<Solid,"parts"> & {parts:(Solid["parts"][number] & {color:string;feature?:string})[]};

// A separate rounded nose can have the right curvature and still float
// off the stem. Extend only the flat end of an axial rectangular stem
// into the nose. Leave the working apex, paint order and feature IDs fixed.
function joinNose(body:Painted,side:Side,layer:number,center:number){
  if(layer===0)return;
  const {t,n,sign}=axes(side);
  const shaft=body.parts[0],tip=body.parts[layer];
  if(shaft.stroke || shaft.start.map(c=>c.verb).join("")!=="MLLLZ")return;
  const vertices=shaft.start.slice(0,4).map(c=>c.values);
  const levels=vertices.map(p=>p[n]*sign);
  const across=vertices.map(p=>p[t]);
  if(new Set(levels).size!==2 || new Set(across).size!==2 ||
    vertices.some((p,i)=>p[0]!==vertices[(i+1)%4][0] && p[1]!==vertices[(i+1)%4][1]))return;
  const axis=center*100/body.box[t+2];
  const hits:number[]=[];
  walkPaint({parts:[tip]},(x,y,u,v)=>{
    const a=[x,y],b=[u,v];
    if((a[t]>axis)!==(b[t]>axis))
      hits.push(sign*(a[n]+(axis-a[t])*(b[n]-a[n])/(b[t]-a[t])));
  });
  if(hits.length!==2)return;
  const end=Math.max(...levels),back=Math.min(...hits),front=Math.max(...hits);
  if(end>back || front<=back)return;
  if(axis<=Math.min(...across) || axis>=Math.max(...across) || back-end>25)
    throw new RelationError("Overlap the rounded nose and the centered shaft of "+body.id+".");
  for(const p of vertices)if(p[n]*sign===end)p[n]=sign*(back+.3*(front-back));
  if(!profile(body,side).rounded)throw new RelationError("Use a narrower shaft behind the rounded end of "+body.id+".");
}

// Keep authored inlays and keys. Retract the artwork just enough for a
// circular end overlapping the original apex. Recheck before seating.
export function roundEnd(body:Painted,side:Side){
  const {rounded,center,r,layer,bottom}=profile(body,side);
  if(rounded)return joinNose(body,side,layer,center);
  const {t,n,sign}=axes(side),w=body.box[t+2],h=body.box[n+2];
  const span=bottom+(sign<0?h:0);
  const radius=Math.min(r*.92,span*.38);
  if(radius<1.5 || body.parts.length>=8 || body.parts.some(p=>p.feature==="capEnd"))
    throw new RelationError("Center a rounded end on "+body.id+" with space for a curved cap.");
  const scale=1-radius/span;
  for(const part of body.parts)for(const c of part.start)
    c.values=c.values.map((v,i)=>i%2===n?(sign>0?v*scale:100-(100-v)*scale):v);
  const xy=(x:number,y:number)=>{
    const u=(center+radius*x)*100/w,v=sign*(bottom+radius*(y-1))*100/h;
    return t?[v,u]:[u,v];
  };
  const k=.55228475;
  const start=[{verb:"M",values:xy(0,1)},...[
    [k,1,1,k,1,0],[1,-k,k,-1,0,-1],[-k,-1,-1,-k,-1,0],[-1,k,-k,1,0,1]
  ].map(([x,y,a,b,c,d])=>({verb:"C",values:[...xy(x,y),...xy(a,b),...xy(c,d)]})),{verb:"Z",values:[]}];
  body.parts.push({...body.parts[layer],feature:"capEnd",start});
  if(!profile(body,side).rounded)
    throw new RelationError("Give "+body.id+" a smooth convex end without a point or flat.");
}
