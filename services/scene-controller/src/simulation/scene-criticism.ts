import {walkPaint} from "./spatial-constraints.ts";
import {RelationError,type Solid} from "./scene-relations.ts";

type Actor=Solid & {label?:string};
const escape=(s:string)=>s.replace(/[.*+?^$()|[\]\\]/g,"\\$&");
const conditional=/\?|\b(?:if|unless|would|could|might|relative|appears|until|then|imagine|before|after|should|will)\b/i;
const center=(a:Actor,k:number,d:number)=>a.boxes[k][d]+a.boxes[k][d+2]/2;
const travel=(a:Actor,k:number,d:number)=>center(a,k,d)-center(a,k-1,d);

// A gap on any projection disproves contact. The converse does not
// establish contact for concave or hollow objects. Only reject a proven
// contradiction. Ignore decorative strokes and use the same bounded
// curve subdivision as the joint solver.
function projections(a:Actor){
  const axes=Array.from({length:16},(_,i)=>({x:Math.cos(i*Math.PI/16),y:Math.sin(i*Math.PI/16),
    min:Infinity,max:-Infinity}));
  const [,,w,h]=a.boxes[0];
  walkPaint(a,(x,y,u,v,stroke)=>{
    if(stroke)return;
    for(const axis of axes){
      const p=(axis.x*w*x+axis.y*h*y)/100,q=(axis.x*w*u+axis.y*h*v)/100;
      axis.min=Math.min(axis.min,p,q);
      axis.max=Math.max(axis.max,p,q);
    }
  });
  return axes;
}

export function reviewRelations(actors:Actor[],steps:string[],links:{from:string;to:string}[]=[],prompt=""){
  const names=actors.map(a=>a.label?.trim().toLowerCase());
  const named=new Map<string,Actor>();
  for(const [i,a] of actors.entries()){
    const name=names[i];
    if(!name || names.indexOf(name)!==names.lastIndexOf(name) || a.turn ||
      a.parts.some(p=>"morph" in p && p.morph) ||
      a.boxes.some(b=>b[2]!==a.boxes[0][2] || b[3]!==a.boxes[0][3]))continue;
    named.set(name,a);
  }
  // A request for seating, clearance and re-engagement implies contact
  // at both ends even if the captions paraphrase the request. Infer the
  // pair only when exactly two rigid actors move on perpendicular axes.
  const seats=/\b(?:sits?|rests?|seats?|locks?) (?:in|into|on|against)\b/i.test(prompt) &&
    /\b(?:drops?|seats?|locks?|falls?|settles?|returns?) (?:back )?(?:in|into|on|against)\b/i.test(prompt);
  if(!named.size && !seats)return;
  const label="("+[...named.keys()].sort((a,b)=>b.length-a.length).map(escape).join("|")+")";
  const pair=new RegExp("\\b"+label+" (touches|contacts|meets|is touching|moves with|is directly attached to|is left of|is right of|is above|is below) (?:the )?"+label+"\\b","gi");
  const single=new RegExp("\\b"+label+" ((?:moves|slides|travels|shifts) (?:to the )?(left|right|up|down)(?:wards?)?|(?:remains|stays|is) (?:stationary|fixed|still|motionless))\\b","gi");
  const shapes=new Map<Actor,ReturnType<typeof projections>>();
  const hull=(actor:Actor)=>{
    if(!shapes.has(actor))shapes.set(actor,projections(actor));
    return shapes.get(actor)!;
  };
  const issues=new Set<string>();
  const apart=(a:Actor,b:Actor,k:number)=>{
    const other=hull(b);
    return hull(a).some(({x,y,min,max},i)=>{
      const shift=x*(a.boxes[k][0]-b.boxes[k][0])+y*(a.boxes[k][1]-b.boxes[k][1]);
      return Number.isFinite(min+other[i].min) &&
        (min+shift>other[i].max+.3 || max+shift<other[i].min-.3);
    });
  };
  if(seats){
    const movers=actors.map(a=>({a,axes:[0,1].filter(d=>a.boxes.some((_,k)=>
      Math.abs(center(a,k,d)-center(a,0,d))>.1))})).filter(m=>m.axes.length);
    if(movers.length===2 && movers.every(({a,axes})=>axes.length===1 && !a.turn &&
      !a.parts.some(p=>"morph" in p && p.morph) && a.boxes.every(b=>b[2]===a.box[2] && b[3]===a.box[3])) &&
      movers[0].axes[0]!==movers[1].axes[0]){
      const [{a},{a:b}]=movers;
      for(const k of [0,steps.length-1])if(apart(a,b,k))
        issues.add("Cue "+(k+1)+" leaves a visible gap between "+a.id+" and "+b.id+". Seat their painted surfaces.");
    }
  }
  for(const [k,line] of steps.entries()){
    if(!named.size || conditional.test(line))continue;
    for(const [,one,verb,two] of line.toLowerCase().matchAll(pair)){
      const a=named.get(one)!,b=named.get(two)!;
      if(a===b)continue;
      let conflict=false;
      if(verb==="moves with"){
        conflict=k>0 && [0,1].some(d=>Math.abs(travel(a,k,d)-travel(b,k,d))>.15);
      }else if(["is above","is below","is left of","is right of"].includes(verb)){
        const d=verb==="is above" || verb==="is below"?1:0;
        const sign=verb==="is above" || verb==="is left of"?-1:1;
        conflict=(center(a,k,d)-center(b,k,d))*sign<-.15;
      }else{
        if(verb==="is directly attached to" && links.some(({from,to})=>
          from===a.id && to===b.id || from===b.id && to===a.id))continue;
        conflict=apart(a,b,k);
      }
      if(conflict)issues.add("Cue "+(k+1)+" shows "+a.id+" and "+b.id+" contradicting '"+verb+"'.");
    }
    if(!k)continue;
    for(const [,name,,dir] of line.toLowerCase().matchAll(single)){
      const a=named.get(name)!;
      const dx=travel(a,k,0),dy=travel(a,k,1);
      const wrong=dir==="left"?dx>=-.1:dir==="right"?dx<=.1:dir==="up"?dy>=-.1:
        dir==="down"?dy<=.1:Math.abs(dx)>.1 || Math.abs(dy)>.1;
      if(wrong)issues.add("Cue "+(k+1)+" shows "+a.id+" contradicting stated "+(dir??"hold")+".");
    }
  }
  if(issues.size)throw new RelationError([...issues].slice(0,4).join(" ")+" Reconcile motion, contact and captions.");
}
