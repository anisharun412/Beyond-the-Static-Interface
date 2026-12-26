import {RelationError,type Solid} from "./scene-relations.ts";
import {indexedRequest,indexGuide} from "./indexed-motion.ts";
import {grade} from "./straight-face.ts";

// Only infer timing from an explicit two-axis sequence and a shared return.
// Retain authored timing on all other prompts, including open-ended motion.
export function travelOrder(prompt:string){
  if(/\b(?:never|without|instead|do not|don't|avoid|simultaneous\w*)\b/i.test(prompt))return;
  const clauses=prompt.toLowerCase().split(/\bthen\b/);
  if(clauses.length!==3 || !/\b(?:move|slide|shift|push|pull|translate)\b/.test(clauses[0]) ||
    !/^\s*(?:return|retract|reset) both\b/.test(clauses[2]))return;
  const directions=clauses.slice(0,2).map(c=>/\b(left|right|up|down)(?:ward[s]?)?\s*[,;.]?\s*$/.exec(c)?.[1]);
  const axes=directions.map(d=>d==="right" || d==="left"?0:1);
  if(directions.includes(undefined) || axes[0]===axes[1])return;
  return axes.map((axis,i)=>({axis,sign:["up","left"].includes(directions[i]!)?-1:1,word:directions[i]!}));
}

type Order=NonNullable<ReturnType<typeof travelOrder>>;
export function timingGuide(prompt:string){
  const order=travelOrder(prompt);
  return order?" Synchronize the four captions. 1: explain the intersection at rest. 2: move only the first guide "+order[0].word+
    ". 3: hold it still and move the second "+order[1].word+
    ". 4: both guides return together, tracing a diagonal home. Give the shared follower two entries in rig.constraints: "+
    '{"kind":"align","actor":"child","target":"guideA","axis":"x"} and '+
    '{"kind":"align","actor":"child","target":"guideB","axis":"y"}. Use your real ids. No centers on the follower. Draw the main silhouette first. Extend both guides beyond the full stroke at both ends.':"";
}

export function translationOnly(prompt:string){
  return !!travelOrder(prompt) ||
    /\b(?:slide[rs]?|sliding|linearly|translates?|straight.line)\b/i.test(prompt) &&
    !/\b(?:turns?|rotat\w*|hinge\w*|cam|lever|linkage|wheel|pivot\w*|crank|gear\w*|screw|oppos\w*|clamp|jaws?|morph\w*|rolls?|bends?|freeform)\b/i.test(prompt);
}

export const sustainedContact=(q:string)=>/\b(?:stay(?:s|ing)?|remain(?:s|ing)?|keep(?:s|ing)?) (?:in )?(?:continuous )?contact (?:with|on)\b/i.test(q) &&
  !/\b(?:without|never|not|avoid|release|separat\w*)\b/i.test(q);

export function translationGuide(prompt:string){
  const indexed=indexedRequest(prompt);
  const slope=!indexed && sustainedContact(prompt) && grade(prompt);
  const ordered=travelOrder(prompt) && /\b(?:intersection|crossing)\b/i.test(prompt);
  if(slope && !ordered)return 'Give title, four short explanatory steps and rig. Draw a side elevation in a 480x240 world. Choose contrasting rig.paper, materials and details. '+
    'Two rig.actors in paint order. First id plate, broad fixed support, NO centers. Second id probe, narrow upright moving tool, give four world centers [x,y] along the support. '+
    'For both give a short label, box [left,top,width,height], and parts. Begin with a solid rect [0,0,100,100]. Add inset details like depth marks in the upper half. '+
    'Each part has hex color and one local shape rect [x,y,width,height] or path M L Q C Z within 0..100. Omit feature keys. '+
    'Use rig.constraints [{"kind":"surface","actor":"probe","target":"plate","side":"top","gaps":[0,0,0,0]}]. '+
    'The compiler cuts the requested slope, profiles the tip and fits height. Never add a separate tip. Explain the physical constraint without claiming a full traverse.';
  return "Author original layered artwork in a 480 by 240 world, y down. Give title, four short explanatory steps, rig.actors in paint order and optional rig.paper. " +
    "Use short distinct ids. Only actor box=[left,top,width,height] and centers use WORLD units. Parts are LOCAL percentages. Each needs hex color and ONE shape: rect [x,y,width,height], circle [cx,cy,radius], or path M L Q C Z. All points in 0..100. For rect use positive sizes, x+width<=100, y+height<=100. Limit to 12 parts total. "+
    (indexed?indexGuide+' Actor ids: tip, stock and (for a spring) mount. Example spring binding: "indexing":{"actor":"tip","target":"stock","side":"top","mount":"mount"}. No seat labels, extra actors or motion fields. Keep clear throughout the slide. ':
      "Moving drivers use ONLY centers, four absolute world [cx,cy] pairs including the starting center. Static actors omit centers. "+
      (ordered?"":"A child can follow a parent id for rigid attachment, or align per axis in rig.constraints. ")+
      (ordered?"Use two long guides and a compact follower with a distinctive tip. Put the runners INSIDE the follower as layers. Span each guide with rect [0,0,100,100] regardless of world length. Add a narrow inset stripe to distinguish each axis. No extra moving actors. The controller reveals the path. ":
      'For riding or touching surfaces use rig.constraints [{"kind":"surface","actor":"movingId","target":"supportId","side":"top","gaps":[0,0,0,0]}]. Use real ids and one clearance per cue. Zero means touch. Centers specify travel along the surface. The controller fits the other coordinate. ')+
      (/\bspring\b/i.test(prompt)?"Supply one rig.joints entry with from and to actor ids, a and b local points on those hosts, spring:true and a contrasting hex color. Keep a visible gap even at peak compression. Omit any separate coil artwork.":"No joint lines."))+
    (indexed?"Stage a section through the latch on a deep blue or graphite ground. Use a single solid stem rect [0,0,100,100] for the tip. The solver rounds its nose when requested. Put trim inside the stem. Use a bright contact edge. ":
      ordered?"Compose a plan view like a plotting instrument on light paper. Use two different guide inks and a saturated nib. ":
      "Choose materials and a viewpoint to reveal what drives the motion. ")+
    "Choose rig.paper and contrasting paint. Circle radius is percent of the SHORT side, at most 50. Center circles inside their part, e.g. [50,50,40]. For trim add radius to rect. Use simple shapes for precision, a short custom path for a distinctive silhouette. Keep labels under 16 characters. Omit unused fields. "+
    (indexed?"":"Use rig.trail with a moving actor id only if a path aids understanding. ")+
    (sustainedContact(prompt)?"Continuous contact requested. Require a surface constraint with four zero gaps. Keep the tip within the support span. ":"")+
    timingGuide(prompt)+" Optional feature key for a detail: 1-6 letters. Keep main silhouettes unnamed. Establish the constraint, reveal what changes, follow the consequence and show the outcome. Use a consistent accent on interacting surfaces.";
}

// Independent clocks would tear a shared attachment. Set the drivers'
// trajectories before the dependency graph resolves any attached parts.
export function orderTravel(actors:Solid[],steps:string[],order:Order){
  if(steps.length!==4 || actors.some(a=>a.turn || a.parts.some(p=>"morph" in p && p.morph) ||
    a.boxes.some(r=>r[2]!==a.box[2] || r[3]!==a.box[3])))
    throw new RelationError("Use four cues and rigid translation for the requested ordered return.");
  for(const a of actors){
    if(!a.to && !a.centers)continue;
    for(const [k,{axis:d,sign}] of order.entries()){
      const values=a.boxes.map(b=>b[d]),start=values[0];
      if(values.every(x=>Math.abs(x-start)<.01))continue;
      const travel=Math.max(...values.map(x=>sign*(x-start)));
      if(travel<1 || values.some(x=>sign*(x-start)<-.01))
        throw new RelationError("Check "+a.id+" travel against the requested directions before returning.");
      a.boxes.forEach((b,i)=>b[d]=start+(i>k && i<3?sign*travel:0));
    }
  }
  if(!/\b(?:return\w*|back|home|reset\w*|initial|original|start\w*|retract\w*)\b/i.test(steps[3]))
    steps[3]="Both movements reverse together, bringing the assembly back to its starting position.";
}

export function checkOrder(actors:Solid[],order:Order){
  for(const [k,{axis,sign,word}] of order.entries()){
    let shown=false;
    for(const a of actors){
      const positions=a.boxes.map(b=>sign*(b[axis]-a.boxes[0][axis]));
      if(positions[2]>.1)shown=true;
      if(positions[2]<-.1 || Math.abs(positions[1]-(k?0:positions[2]))>.1 || Math.abs(positions[3])>.1)
        throw new RelationError("Check "+a.id+" at each cue. Move "+word+" only at cue "+(k+2)+" and reverse at cue 4.");
    }
    if(!shown)throw new RelationError("Missing movement "+word+" at cue "+(k+2)+". Give the driver real travel.");
  }
}

// The two moves are orthogonal. A simultaneous return cannot retrace
// the two legs. Preserve the author's explanation when it fits the cue.
export function groundCrossing(steps:string[],order:Order,label?:string){
  const name=label && /^[a-zA-Z][\w -]*$/.test(label)?label:"follower";
  const subject=/^the /i.test(name)?name:"the "+name;
  const directions=(line:string)=>[...line.matchAll(/\b(?:slide|shift|move|go|carry|travel|push|pull|drive|drop|rise|advance|draw|run)\w*\b[^,.;:!?]{0,50}?\b(right|left|up|down)(?:wards?)?\b/gi)]
    .map(m=>m[1].toLowerCase());
  const lines=steps.map(directions);
  const delayed=!lines[1].includes(order[0].word) && lines[2].includes(order[0].word) &&
    lines[3].includes(order[1].word);
  for(const [k,{axis,word}] of order.entries()){
    const i=k+1;
    if(!delayed && !lines[i].some(d=>d!==word))continue;
    const guide=axis===0?"vertical":"horizontal",held=axis===0?"height":"horizontal position";
    steps[i]="The "+guide+" guide moves "+word+", carrying "+subject+" with it. The other guide fixes its "+held+".";
  }
  if(delayed || /\bretrac\w*|\bsame (?:path|route)\b|\bone at a time\b/i.test(steps[3]) ||
     lines[3].some(d=>order.some(o=>o.word===d)))
    steps[3]="Both guides reverse together. Their intersection carries "+subject+" diagonally back to its starting position.";
}
