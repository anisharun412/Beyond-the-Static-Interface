import {walkPaint} from "./spatial-constraints.ts";

type Box=[number,number,number,number];
type Point=[number,number];
type Side="left"|"right"|"top"|"bottom";
type Body=Parameters<typeof walkPaint>[0] & {
  id:string;box:Box;boxes:Box[];follow?:string;turn?:unknown;to?:Box;
  centers?:number[][];
  dock?:{target:string;side:Side;gaps:number[]};
  pinTo?:{target:string;at:Point;self:Point};
};
type Joint={from:string;to:string;a:Point;b:Point;spring?:boolean};
const opposite={left:"right",right:"left",top:"bottom",bottom:"top"} as const;

export const slidingOutlet=(text:string)=>/\b(?:slid(?:e|ing)|guillotine)\s+(?:gate|shutter)\b/i.test(text) &&
  /\b(?:grain|sand|powder|pellets|bulk material|hopper|silo)\b/i.test(text) &&
  !/\b(?:lever|hinged?|rotary|screw|rack|gear|linkage|freeform)\b/i.test(text);

export const outletGuide="Draw an original section of the outlet in a 480x240 world. Four steps: closed, slide clear, steady discharge, close. In rig.actors draw a fixed actor id bin with a flat narrow bottom mouth and a filled actor id gate with flat top. The gate box supplies its dimensions; the controller seats it under the mouth, slides it in rig.openSide and draws a falling stream only while clear. No separate particles. Attach the handle or slider detail using pinTo with target gate, at and self in local percent. Leave space below and keep the slide lane clear. Explain which parts move together. No speed or flow numbers.";

// A shutter translates tangentially across the filled support face. Other
// components can attach to it through the same dependency graph as any slider.
export function slideOutlet(bodies:Map<string,Body>,side:"left"|"right",steps:string[]){
  const source=bodies.get("bin"),gate=bodies.get("gate");
  if(!source || !gate || steps.length!==4 || [source,gate].some(a=>a.pinTo || a.dock ||
    a.follow || a.to || a.centers || a.turn || a.parts.some(p=>"morph" in p && p.morph)))throw Error("Invalid outlet contact");
  const a=face(source,"bottom"),b=face(gate,"top");
  const [x,y,w,h]=source.box,[,,u,v]=gate.box;
  const mouth=x+w*a[0]/100;
  const sign=side==="right"?1:-1;
  const shut=mouth-u*b[0]/100,open=mouth+(sign>0?12:-12-u);
  const top=y+h*a[1]/100-v*b[1]/100;
  gate.boxes=[shut,open,open,shut].map(l=>[l,top,u,v]);
  const errors=[/\b(?:already open|grain flows|flowing freely)\b/i,
    sign>0?/\b(?:slides?|moves?|pulls?) (?:to the )?left\b/i:/\b(?:slides?|moves?|pulls?) (?:to the )?right\b/i,
    /\b(?:closed|blocked|stops? flowing)\b/i,/\b(?:still open|flows freely|continues flowing)\b/i];
  const captions=["The gate covers the outlet.","The gate slides "+side+" and uncovers the outlet.",
    "The slide holds still while material falls through the opening.","The slide covers the opening and stops the flow."];
  steps.forEach((s,i)=>{if(errors[i].test(s))steps[i]=captions[i];});
}

// A support point on the outermost filled face. Prefer the middle of a
// continuous edge. Averaging disconnected edges could put the pin in air.
export function face(body:Body,side:Side):Point{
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
    const {id,follow,dock,pinTo,box}=body;
    if(done.has(id) || !(follow || dock || pinTo))return;
    if(visiting.has(id))throw Error("Cyclic attachment");
    visiting.add(id);
    const parent=bodies.get(follow??dock?.target??pinTo!.target);
    if(!parent || [follow,dock,pinTo].filter(Boolean).length!==1 || body.to || body.centers || body.turn || parent.turn ||
      parent.to && parent.to.slice(2).some((n,i)=>n!==parent.box[i+2]) ||
      [body,parent].some(b=>b.parts.some(p=>"morph" in p && p.morph)))
      throw Error("Invalid attachment");
    visit(parent);
    const [, ,w,h]=box;
    if(pinTo){
      const {at,self}=pinTo;
      body.boxes=parent.boxes.map(([x,y,u,v])=>[
        x+(u*at[0]-w*self[0])/100,y+(v*at[1]-h*self[1])/100,w,h]);
    }else if(dock){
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

// A spring acting against an end stop has two constraints. As the slider
// clears the stop by d, its spring shortens by exactly d. Docking the
// backing to the far face using the complementary gaps keeps it fixed,
// even for inset and asymmetric artwork. The usual solver seats both pins.
export function springStop(text:string){
  return /\bspring[- ](?:loaded|biased|backed)\b/i.test(text) &&
    /\b(?:check|non[- ]return|one[- ]way|poppet)\s+valve\b/i.test(text) &&
    !/\b(?:swing|flap|hinge\w*|torsion|diaphragm|rotary|springless|without|no spring)\b/i.test(text);
}
export const stopGuide=" Draw a cutaway. Give the fixed valve seat, moving poppet and rear support distinct solid actors. The poppet MUST dock to the seat, e.g. dock {target:'seat',side:'right',gaps:[0,38,38,0]}. Choose the axis and opening. Leave 24 units around the poppet and use flat contact faces. Add exactly one rig.joints entry from the poppet id to the rear support id with spring:true, a:[100,50], b:[0,50] and a contrasting color. The solver aligns the support, sets the pins and draws the spring and a flow indicator. No separate spring or water actor. Describe shut, lifted by forward pressure, open, then reseated against backflow.";

type StopActor={id:string;box:Box;dock?:Body["dock"];pinTo?:unknown;to?:unknown;centers?:unknown;follow?:unknown;turn?:unknown;poses?:unknown};
export function seatSpring(actors:StopActor[],links:Joint[],steps:string[]){
  const link=links[0];
  const moving=actors.find(a=>a.id===link?.from),support=actors.find(a=>a.id===link?.to);
  const seat=actors.find(a=>a.id===moving?.dock?.target);
  const movingHost=(a:StopActor)=>a.to || a.turn || a.follow || a.centers || a.poses || a.dock || a.pinTo;
  if(links.length!==1 || !link.spring || !moving?.dock || !support || !seat ||
    support===seat || movingHost(seat) || movingHost(support))throw Error("Invalid spring stop");
  const {side,gaps}=moving.dock;
  const lift=gaps[1];
  if(steps.length!==4 || gaps.length!==4 || gaps[0]!==0 || gaps[3]!==0 ||
    lift<4 || lift>180 || gaps[2]!==lift)throw Error("Invalid spring stop");
  const axis=side==="left" || side==="right"?0:1;
  const sign=side==="left" || side==="top"?-1:1;
  const clearance=sign*(support.box[axis]-seat.box[axis])-
    (sign===1?seat:support).box[axis+2]-moving.box[axis+2];
  const span=Math.max(lift+18,Math.min(210,clearance));
  support.dock={target:moving.id,side,gaps:gaps.map(d=>span-d)};
  const closed=/\b(?:is |stays |remains )?(?:shut|sealed|seated|closed)\b|\bblocks? (?:the )?flow\b/i;
  const open=/\b(?:is |stays |remains )(?:lifted|open|unseated)\b|\bwater flows? through\b/i;
  const captions=["The spring holds the valve against its seat.","Forward pressure lifts the valve against the spring.",
    "The gap stays open while forward pressure holds the spring compressed.","The spring reseats the valve and blocks reverse flow."];
  steps.forEach((s,i)=>{
    const unseen=/\b(?:outlet|exits?|downstream pipe|discharge port)\b/i;
    if((gaps[i]?closed:open).test(s) || unseen.test(s))steps[i]=captions[i];
  });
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
