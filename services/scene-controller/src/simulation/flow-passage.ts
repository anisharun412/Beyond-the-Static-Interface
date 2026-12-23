import {z} from "zod";
import {legibleInk} from "./visual-critic.ts";

export const passageQuestion=(s:string)=>/\b(?:flap|damper)\b/i.test(s) &&
  /\b(?:duct|ventilation|airflow|air passage|air duct)\b/i.test(s) &&
  !/\b(?:butterfly|multiple|center|centre|louver|rotary|balanced|bottom[- ]hinged|(?:lower|bottom) (?:duct )?wall|floor[- ]mounted)\b/i.test(s);
const color=z.string().regex(/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i);
export const passage=z.strictObject({
  wall:color,blade:color,flow:color,direction:z.enum(["left","right"]),
  openAngle:z.number().min(0).max(26),thickness:z.number().min(9).max(22),
  bladeLabel:z.string().trim().min(1).max(16).regex(/^[^\r\n{}]+$/)
});
export const passageGuide="Compose a side cutaway of a duct flap hinged to the UPPER wall. Four steps: vertical blade seals the lower wall, free tip swings up downstream, air passes beneath the stationary lifted blade, blade swings down to vertical and seals again. Explain these poses without inventing springs or actuators. Choose a dark paper, passage colors wall, blade, flow, flow direction left or right, bladeLabel, thickness 9..22 and openAngle 0..26 degrees below horizontal. Design original bladeDetails and wallDetails as arrays of overlays. Each part has color and a local rect, circle or path in 0..100. The blade and walls are long horizontal strips before rotation. Use distinctive section cuts, stiffeners or rivets. The compiler mounts the blade and times airflow. Do not invent separate supports, arrows, or an extra mechanism.";

// Keep authored prose unless a concrete claim conflicts with the solved pose.
// Replace the affected cue as a unit, since a single swapped adjective can
// leave a contradictory causal explanation in the rest of the sentence.
export function passageCaptions(steps:string[],p:z.infer<typeof passage>){
  const side=p.direction,other=side==="left"?"right":"left";
  const grounded=[
    "The blade hangs vertically from the upper hinge. Its free end touches the lower wall and blocks the duct.",
    "The upper hinge stays fixed as the blade swings up to the "+side+". A gap opens under the free end.",
    "The blade holds steady while air travels from "+other+" to "+side+" through the gap below it.",
    "The blade swings back down to vertical. Its tip meets the lower wall again and closes the passage."
  ];
  return steps.map((line,i)=>{
    const wrongHinge=/\b(?:hinge(?:d| pin)?|pivot(?:s| pin)?)\s+(?:(?:is|fixed|mounted|attached|located|anchored|on|at|to|along|in|the|a)\s+)*(?:lower|bottom|floor)\b|\b(?:lower|bottom)[- ](?:wall[- ])?(?:hinge|pivot)\b/i;
    const wrongSeal=/\b(?:flap|blade|damper|it)\s+(?:hangs?|rests?|sits?|lies|is|stays?|returns? to|swings? to)\s+(?:a |fully )?horizontal(?:ly)?\b/i;
    const wrongFlow=new RegExp("\\b"+side+"(?:-| )to(?:-| )"+other+"\\b","i");
    const conflict=wrongHinge.test(line) || wrongFlow.test(line) ||
      ((i===0 || i===3) && wrongSeal.test(line)) ||
      (i===2 && /\b(?:air|flow|airflow)\b[^.?!]{0,45}\b(?:above|over) the (?:blade|flap)\b/i.test(line));
    return conflict?grounded[i]!:line;
  });
}

// Hold the flap clear while the stream passes. During either swing the
// stream sits entirely outside the sweep. The wall spacing bounds the
// complete sweep of the rounded free end.
export function passageMotion(p:z.infer<typeof passage>,paper:string){
  const right=p.direction==="right",open=right?p.openAngle:180-p.openAngle;
  const h=p.thickness,r=h/2,w=132+r;
  const blade={width:w,height:h,pivot:[100*r/w,50],angles:[90,open,open,90],label:p.bladeLabel};
  const straight=100*(1-r/w);
  const face=[
    {rect:[100-straight,0,2*straight-100,100],color:p.blade},
    {circle:[100-straight,50,50],color:p.blade},
    {circle:[straight,50,50],color:p.blade}
  ];
  const flow=legibleInk(p.flow,paper);
  const paths=right
    ?["M0 25 H91 L79 4 M91 25 L79 46","M16 74 H100 L88 53 M100 74 L88 95"]
    :["M100 25 H9 L21 4 M9 25 L21 46","M84 74 H0 L12 53 M0 74 L12 95"];
  const xs=right?[54,62,418,426]:[426,418,62,54];
  const stream={role:"scenery",box:[0,0,88,32],centers:xs.map(x=>[x,151]),
    parts:paths.map(path=>({path,color:flow,stroke:2}))};
  return {blade,face,stream};
}
