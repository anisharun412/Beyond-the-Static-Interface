import {z} from "zod";
import {legibleInk} from "./visual-critic.ts";

export const passageQuestion=(s:string)=>/\b(?:flap|damper)\b/i.test(s) &&
  /\b(?:duct|ventilation|airflow|air passage|air duct)\b/i.test(s) &&
  !/\b(?:butterfly|multiple|center|centre|louver|rotary|balanced)\b/i.test(s);
const color=z.string().regex(/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i);
export const passage=z.strictObject({
  wall:color,blade:color,flow:color,direction:z.enum(["left","right"]),
  openAngle:z.number().min(0).max(26),thickness:z.number().min(9).max(22),
  bladeLabel:z.string().trim().min(1).max(16).regex(/^[^\r\n{}]+$/)
});
export const passageGuide="Compose a side cutaway of an edge-hinged duct flap. Four steps: blocked, lift, air travels through the opening, close. Choose a dark paper, passage colors wall, blade, flow, flow direction left or right, bladeLabel, thickness 9..22 and openAngle 0..26 degrees below horizontal. Design original bladeDetails and wallDetails as arrays of overlays. Each part has color and a local rect, circle or path in 0..100. The blade and walls are long horizontal strips before rotation. Use distinctive section cuts, stiffeners or rivets. The compiler mounts the blade and times airflow. Do not invent separate supports, arrows, or an extra mechanism.";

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
