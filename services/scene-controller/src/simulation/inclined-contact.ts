import {z} from "zod";
import {round} from "./art.ts";
import {legibleInk} from "./visual-critic.ts";

// A translating plane and a guided, round follower. This relationship is
// affine in travel. The same interpolation clock keeps the bodies tangent
// between the authored samples, including a hold or a reversal.
export const inclinedQuestion=(s:string)=>/\b(?:wedge|inclined (?:plane|face|slide)|sliding ramp)\b/i.test(s) &&
  /\b(?:follower|lift\w*|rais\w*|vertical\w*|plunger)\b/i.test(s) &&
  !/\b(?:rotat\w*|friction|force calculation|curved|double wedge|screw|pulley|gear\w*|hinged?)\b/i.test(s);

const ink=z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);
const label=z.string().trim().min(1).max(18).regex(/^[^\r\n{}]+$/);
export const incline=z.strictObject({
  direction:z.enum(["left","right"]),run:z.number().min(125).max(235),
  rise:z.number().min(32).max(96),radius:z.number().min(8).max(19),
  progress:z.array(z.number().min(0).max(1)).length(4),
  slide:ink,shaft:ink,frame:ink,accent:ink,
  slideLabel:label,followerLabel:label
});
export const inclineGuide="Explain a guided follower on a straight translating ramp. Provide title, four causal steps and incline. Choose direction of input travel during lift, run (125..235), rise (32..96), roller radius (8..19), and progress fractions from 0 low to 1 lifted, one per step. A return stroke is optional. Choose hex colors slide, shaft, frame, accent and dark paper. Name the slide and follower. The compiler solves the ramp, roller, guide, shaft and rail. Author original details as parts for the moving slide's long lower face and the follower's top cap. Draw distinctive machining, cutaways or etched marks with local rect, circle or M L Q C Z path in 0..100 and color. No separate arrows in empty space. Explain where the contact moves. No force estimates.";

export function inclineMotion(p:z.infer<typeof incline>){
  if(Math.max(...p.progress)-Math.min(...p.progress)<.2)throw Error("Insufficient slide travel");
  const {run,rise,radius:r}=p,sign=p.direction==="right"?1:-1;
  const hyp=Math.hypot(run,rise),x=240,bed=226,depth=26;
  const contactX=x-sign*r*rise/hyp;
  const poses=p.progress.map(value=>{
    const t=.82-.64*value;
    const left=contactX-run*(sign>0?t:1-t);
    const y=bed-depth-rise*(1-t)-r*run/hyp;
    return {left,y};
  });
  const minY=Math.min(...poses.map(s=>s.y)),maxY=Math.max(...poses.map(s=>s.y));
  const stem=maxY-minY+r+58;
  const rampTop=bed-depth-rise;
  const high=sign>0?0:100,low=100-high,edge=round(100*rise/(rise+depth));
  const left=Math.min(...poses.map(s=>s.left))-10,right=Math.max(...poses.map(s=>s.left))+run+10;
  const shade=legibleInk(p.accent,p.frame);
  const accent=legibleInk(p.accent,p.slide);
  const rail={id:"rail",box:[left,bed,right-left,14],parts:[
    {rect:[0,0,100,100],color:p.frame},{rect:[0,0,100,15],color:shade},
    {rect:[3,68,94,8],color:shade}]};
  const slide={id:"slide",label:p.slideLabel,box:[0,rampTop,run,rise+depth],
    centers:poses.map(s=>[s.left+run/2,rampTop+(rise+depth)/2]),parts:[
      {path:"M"+high+" 0 L"+low+" "+edge+" V100 H"+high+" Z",color:p.slide},
      {path:"M"+high+" 3 L"+low+" "+(edge+3),color:accent,stroke:1.6}]};
  const trim={id:"trim",box:[0,0,run-14,14],centers:poses.map(s=>[s.left+run/2,bed-11])};
  const shaft={id:"shaft",box:[0,0,18,stem],
    centers:poses.map(s=>[x,s.y-stem/2]),parts:[
      {rect:[0,0,100,100],color:p.shaft},{rect:[12,0,14,100],color:legibleInk(p.accent,p.shaft)}]};
  const cap={id:"cap",label:p.followerLabel,box:[0,0,60,16],centers:poses.map(s=>[x,s.y-stem])};
  const guide={id:"guide",box:[x-32,minY-r-40,64,30],parts:[
    {rect:[0,0,36,100],color:p.frame},{rect:[64,0,36,100],color:p.frame},
    {rect:[26,0,10,100],color:shade},{rect:[64,0,10,100],color:shade}]};
  const roller={id:"roller",box:[0,0,2*r,2*r],centers:poses.map(s=>[x,s.y]),parts:[
    {circle:[50,50,50],color:accent},{circle:[50,50,36],color:p.frame},
    {circle:[50,50,16],color:shade}]};
  return {rail,slide,trim,shaft,cap,guide,roller};
}
