import {RelationError,type Solid} from "./scene-relations.ts";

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
  return order?" The user specifies a sequence. Four steps exactly. Start at rest. Move only the first guide "+
    order[0].word+" (poses [0,1,1,0]). Hold it and move the second "+order[1].word+
    " (poses [0,0,1,0]). Return BOTH to start. For a shared follower use two align constraints on separate axes, no offsets, no joints.":"";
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
