import {z} from "zod";
import {axes,surfaceGap} from "./contour-contact.ts";
import {RelationError,type Solid} from "./scene-relations.ts";
import {walkPaint} from "./spatial-constraints.ts";

const ref=z.string().regex(/^[a-zA-Z][\w-]{0,17}$/);
export const indexing=z.strictObject({
  actor:ref,target:ref,side:z.enum(["top","bottom","left","right"]),
  pitch:z.number().min(25).max(55).optional(),
  reverse:z.boolean().optional()
});
export type Indexing=z.infer<typeof indexing>;
export const indexedRequest=(q:string)=>/\bnext (?:v[- ]?)?(?:notch|groove|recess|detent)\b/i.test(q) &&
  /\b(?:slid\w*|translat\w*|linear)\b/i.test(q) && !/\b(?:rotat\w*|wheel|pivot\w*)\b/i.test(q);

export const indexGuide=" Use rig.indexing={actor: moving tip id, target: sliding stock id, side: 'top'} with real ids. Choose pitch 25..55 percent. The controller cuts two V seats, aligns the tip and moves the stock left by one pitch (reverse:true for right). Do not draw recesses, motion fields, centers or constraints. Stock first layer MUST be a solid rect [0,0,100,100]. Give the stock a long section, at least six tip widths. Draw a filled rounded tip pointing down, centered horizontally. Leave generous spring space above it. Give four distinct causal captions: pressure holds the first seat, lift clear against resistance, slide under the raised tip, engage the second seat. Keep a wide view while sliding. Use material detail below the seats.";

type Body=Solid & {follow?:string;dock?:unknown;pinTo?:unknown};
type Link={from:string;to:string;spring?:boolean;a:[number,number];b:[number,number]};

// A feature belongs to a local perimeter, never to the nearest point
// on screen. The same index survives reversal, camera moves and replay.
export function indexMotion(spec:Indexing,bodies:Map<string,Body>,joints:Link[]){
  const tool=bodies.get(spec.actor),stock=bodies.get(spec.target);
  const rigid=(a:Body)=>!a.follow && !a.pinTo && !a.dock && !a.turn && !a.to &&
    a.boxes.length===4 && !a.parts.some(p=>"morph" in p && p.morph);
  if(!tool || !stock || tool===stock || !rigid(tool) || !rigid(stock))
    throw new RelationError("Use two independent rigid bodies and four cues for indexing.");
  const {n,t,sign}=axes(spec.side);
  const uv=(x:number,y:number):[number,number]=>{
    const v=sign===1?y:100-y;
    return t===0?[x,v]:[v,x];
  };
  const pitch=spec.pitch??40;
  const length=stock.box[t+2],depth=stock.box[n+2],width=tool.box[t+2];
  const half=Math.min(pitch*.44,(100-pitch)*.42,Math.max(9,100*width/length));
  if(half*length/100<width*.65 || depth<8)
    throw new RelationError("Widen the stock or reduce the tip width so two separate recesses fit.");
  const cut=Math.min(46,half*length/depth);
  const seats=[50-pitch/2,50+pitch/2].map((center,id)=>({
    center,id:"art-"+stock.id+"_seat"+id,
    lip:[uv(center-half,0),uv(center,cut),uv(center+half,0)]
  }));
  const base=stock.parts[0];
  if(base.stroke || base.start.map(c=>c.verb).join("")!=="MLLLZ" ||
    base.start.flatMap(c=>c.values).join()!=="0,0,100,0,100,100,0,100")
    throw new RelationError("Give the stock one filled rect [0,0,100,100] first. The controller cuts both seats.");
  base.start=[uv(0,0),...seats.flatMap(s=>s.lip),uv(100,0),uv(100,100),uv(0,100)]
    .map((values,i)=>({verb:i?"L":"M",values:values as number[]}));
  base.start.push({verb:"Z",values:[]});
  // Preserve decorative layers on the solid web, below both cuts.
  for(const p of stock.parts.slice(1))for(const c of p.start)
    c.values=c.values.map((v,d)=>d%2!==n?v:(sign>0?cut+4:0)+v*(96-cut)/100);
  let tip=-Infinity,lo=0,hi=0;
  walkPaint(tool,(x,y,u,v,stroke)=>{
    if(stroke)return;
    for(const point of [[x,y],[u,v]]){
      const level=point[n]*sign;
      if(level>tip){tip=level;lo=hi=point[t];}
      if(level===tip){lo=Math.min(lo,point[t]);hi=Math.max(hi,point[t]);}
    }
  });
  if(!Number.isFinite(tip))throw new RelationError("Use a solid filled tip.");
  const center=tool.box[t]+width*(lo+hi)/200;
  const face=stock.box[n]+(sign>0?0:depth);
  const first=spec.reverse?1:0;
  const clearance=Math.max(5,Math.min(15,depth*.3));
  const gap=surfaceGap(tool,stock,spec.side);
  for(let k=0;k<4;k++){
    const a=tool.boxes[k],b=stock.boxes[k];
    b[n]=stock.box[n];b[t]=center-length*seats[k<2?first:1-first].center/100;
    a[t]=tool.box[t];a[n]=face-sign*(tip*tool.box[n+2]/100+clearance);
    if(k===0 || k===3){
      const advance=gap(k);
      if(!Number.isFinite(advance) || advance<clearance+1)
        throw new RelationError("Narrow the tool tip to enter the recess, leaving a visible seated depth.");
      a[n]+=sign*advance;
    }
  }
  const springs=joints.filter(j=>j.spring);
  if(springs.length>1)throw new RelationError("Use a single return spring.");
  for(const j of springs){
    const end=j.from===tool.id?"a":j.to===tool.id?"b":undefined;
    const mount=bodies.get(end==="a"?j.to:j.from);
    if(!end || !mount || mount===stock || mount===tool || !rigid(mount) || mount.centers)
      throw new RelationError("Join the tip to a separate fixed spring support.");
    j[end]=uv(50,0);
    j[end==="a"?"b":"a"]=uv(50,100);
    const limit=tool.boxes[1][n]+(sign>0?0:tool.box[n+2])-sign*22;
    for(const b of mount.boxes){
      b[t]=tool.box[t]+(width-b[t+2])/2;
      const edge=b[n]+(sign>0?b[n+2]:0);
      if(sign*(edge-limit)>0)b[n]+=limit-edge;
    }
  }
  return {seats,first,stock,tool};
}
