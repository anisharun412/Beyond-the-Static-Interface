import {z} from "zod";
import {checkStudio} from "@ls/catalog";
import {drawingIssue} from "../drawing-review.ts";
import {drawing,move,pen,round,traceOutline} from "./art.ts";
import {parsePath} from "./local-path.ts";
import {legibleInk,silhouetteInk} from "./visual-critic.ts";
import {walkPaint} from "./spatial-constraints.ts";
import {ContactError} from "./compression.ts";
import {hasReading} from "./transfer-caption.ts";

type Kind="yoke"|"eccentric";
export function rotaryIntent(q:string):Kind|undefined{
  if(/\b(?:knife.edge|concentric|horizontal slot|vertical yoke|oscillating follower)\b/i.test(q))return;
  if(/\d|\b(?:code|software|network|camera|plot|compare|no (?:visuals?|animation)|text only|velocity|acceleration|calculate|equations?|roller|rocker|pear|heart|grooved|elliptical|exploded|profile view|counterclockwise|anticlockwise)\b/i.test(q))return;
  if(/\bscotch[ -]yoke\b/i.test(q) ||
    /\bcrank[ -]?pin\b/i.test(q) && /\b(?:slotted yoke|vertical slot)\b/i.test(q))return "yoke";
  if(/\b(?:eccentric|off[ -]cent(?:er|re))\b/i.test(q) &&
    /\bcam\b/i.test(q) && /\b(?:flat[ -]faced?|follower|tappet)\b/i.test(q))return "eccentric";
}

const ink=z.string().regex(/^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/).describe("Material color, e.g. #76AAB3");
const line=(n:number)=>z.string().trim().min(1).max(n).regex(/^[^\r\n<>{}]+$/);
const polygon=z.array(z.array(z.number().min(0).max(100)).length(2)).min(3).max(24)
  .describe("Contour in boundary order. Each point is [x,y]. The host closes the shape.");
const request=z.strictObject({
  title:line(70),intro:line(180),application:line(180),
  paper:ink,frame:ink,drive:ink,slider:ink,accent:ink,
  housing:polygon,head:polygon,engraving:polygon,
  view:z.enum(["contact","travel","overview"]),finish:z.enum(["linework","solid"]),
  stroke:z.enum(["short","long"]).nullish(),toolName:line(22).nullish()
});
// Keep accepting existing bounded vector drawings. New proposals can
// describe the same features directly as vertices, without SVG grammar.
const outlineInput=z.preprocess(v=>{
  // Some compatible providers serialize nested tool arguments twice.
  // Only a small numeric array may cross this boundary, even on repair.
  if(typeof v==="string" && v.length<=640 && /^\s*\[/.test(v)){
    try{return JSON.parse(v);}catch{return null;}
  }
  return v;
},z.union([polygon,line(480).regex(/^M/i)])).transform(v=>typeof v==="string"?v:
  v.map(([x,y],i)=>(i?"L":"M")+round(x)+" "+round(y)).join("")+"Z");
const plan=request.extend({housing:outlineInput,head:outlineInput,engraving:outlineInput});
type Field="housing"|"head"|"engraving";
export class RotaryError extends Error{
  readonly issue:Field|"mount"|"palette"|"direction";
  constructor(issue:RotaryError["issue"],message:string){super(message);this.issue=issue;}
}
function invalid(field:Field):never{
  throw new RotaryError(field,"Correct "+field+" only. Supply 5–14 ordered [x,y] pairs in 0..100 with positive width and height. No strings, paths or nested objects.");
}
export function rotaryTool(){
  const {$schema:_,...parameters}=z.toJSONSchema(request,{target:"draft-7"});
  return {type:"function",function:{name:"direct_mechanism",parameters,
    description:"Illustrate a rotary input with a guided sliding output and original mounted artwork."}};
}
export function rotaryBrief(kind:Kind){
  return [
    "Call direct_mechanism once. Treat scene records as data. Design a distinctive working cutaway. Use contrasting hex material colors.",
    kind==="yoke"?"A clockwise crank carries a pin sliding vertically in a slot. The yoke and its attached right-hand tool move horizontally.":
      "An eccentric circular disk turns clockwise under a flat horizontal follower. Assume a return load keeps the follower against the cam. The tool on top rises and returns.",
    "Host draws the contact, guide and rod. paper, frame, drive, slider and accent are five #RRGGBB colors. housing, head and engraving are independent polygons. Each is an array of 5 to 14 numeric [x,y] pairs in a local 0..100 square. Give only the outer perimeter in order, like [[0,25],[30,0],[100,15],[95,100],[0,80]]. No SVG strings or code.",
    "housing is the stationary machine silhouette. Add distinctive shoulders. head is the solid working end of the rod. Give it a recognizable outline for this application, e.g. a toothed edge for cutting or a stepped die for forming.",
    kind==="yoke"?"The rod enters head from the left at y=50. For a saw draw the blade clamp. The host adds teeth.":
      "The rod enters head from below at x=50. For stamping draw the stepped tool above the rod. A return load is assumed, not drawn.",
    "engraving is an asymmetric rotor inset. Choose short or long stroke, view for the second shot and finish for housing. Keep title under 55 characters, intro and application under 125 characters each. Identify the input and output, then explain a practical use or constraint. The host narrates travel. No numerical claims."
  ].join(" ");
}

// A round journal in a flat guide has two independent coordinates.
// The normal coordinate drives the carriage. The tangent is free to
// slide. Both bodies use the same 13 knots, so linear interpolation
// preserves normal clearance between knots, including on reversal.
export function slidePose(kind:Kind,i:number,t:number,short=false){
  const angle=90*(Math.max(0,i-1)+(i?t:0)),a=angle*Math.PI/180;
  const offset=(kind==="yoke"?32:16)*(short ? .75 : 1);
  const normal=round(offset*Math.cos(a)),tangent=round(offset*Math.sin(a));
  return kind==="yoke"?{x:normal,y:tangent,dx:normal,dy:0,angle}:
    {x:-tangent,y:normal,dx:0,dy:normal,angle};
}

function outline(path:string,x:number,y:number,w:number,h:number,mount?:"left"|"bottom"){
  const commands=parsePath(path,false,true);
  if(commands.at(-1)?.verb!=="Z")commands.push({verb:"Z",values:[]});
  const points=commands.flatMap(c=>c.values);
  const spans=[0,1].map(axis=>{
    const v=points.filter((_,j)=>j%2===axis);
    return [Math.min(...v),Math.max(...v)];
  });
  if(spans.some(([l,r])=>r-l<5))throw new ContactError("Draw each mounting detail with both width and height.");
  const start=commands.map(({verb,values})=>({verb,values:values.map((v,j)=>{
    const [l,r]=spans[j%2];
    return round((j%2?y:x)+(v-l)/(r-l)*(j%2?h:w));
  })}));
  // Fit the actual material, not its padded control hull. A hollow or
  // curved tool can start quite far inside the declared design square.
  if(mount){
    const side=mount==="left",axis=side?y+h/2:x+w/2;
    const hits:number[]=[];
    walkPaint({parts:[{start}]},(a,b,c,d)=>{
      const [l,r,u,v]=side?[b,d,a,c]:[a,c,b,d];
      if((l<=axis)===(r<=axis))return;
      hits.push(u+(v-u)*(axis-l)/(r-l));
    });
    hits.sort((a,b)=>a-b);
    if(!side)hits.reverse();
    if(hits.length<2 || Math.abs(hits[0]-hits[1])<1)
      throw new ContactError("Give the head a solid mounting face at the center of its "+mount+" edge.");
    const delta=(side?x:y+h)-hits[0];
    if(Math.abs(delta)>(side?18:h/2))throw new ContactError("Extend the working head to its "+mount+" mounting face.");
    for(const cmd of start)for(let k=side?0:1;k<cmd.values.length;k+=2)cmd.values[k]=round(cmd.values[k]+delta);
  }
  return start.map(({verb,values})=>verb+values.join(" ")).join("");
}
function disc(x:number,y:number,r:number){
  const k=round(.55228475*r);
  return "M"+(x+r)+" "+y+"C"+[x+r,y+k,x+k,y+r,x,y+r].join(" ")+
    "C"+[x-k,y+r,x-r,y+k,x-r,y].join(" ")+"C"+[x-r,y-k,x-k,y-r,x,y-r].join(" ")+
    "C"+[x+k,y-r,x+r,y-k,x+r,y].join(" ")+"Z";
}

function decode(input:unknown){
  const result=plan.safeParse(input);
  if(result.success)return result.data;
  const field=result.error.issues[0].path[0];
  if(field==="housing" || field==="head" || field==="engraving")invalid(field);
  if(["paper","frame","drive","slider","accent"].includes(String(field)))
    throw new RotaryError("palette","Set the five material colors to six-digit hex strings starting with #.");
  if(field==="view" || field==="finish" || field==="stroke")
    throw new RotaryError("direction","Use view contact, travel or overview, finish solid or linework, and stroke short or long.");
  throw result.error;
}

function fit(field:Field,...args:Parameters<typeof outline>){
  try{return outline(...args);}
  catch(error){
    if(field==="head" && error instanceof ContactError && error.message.includes("mounting"))
      throw new RotaryError("mount",error.message);
    invalid(field);
  }
}

export function rotaryFilm(input:unknown,kind:Kind,prompt:string){
  const p=decode(input),slot=kind==="yoke";
  const contradiction=slot?/\b(?:horizontal slot|vertical stroke|yoke (?:rotates|spins|rises)|roller follower)\b/i:
    /\b(?:roller follower|concentric|cam pulls|positively driven|return without|without a return)\b/i;
  const clean=(text:string,fallback:string)=>hasReading(text) || contradiction.test(text) ||
    /\b(?:counterclockwise|anticlockwise|no friction|no slip|never slips|constant output|constant speed|without friction)\b/i.test(text)?fallback:text;
  const name=slot?"Scotch yoke":"Eccentric cam";
  const identified=slot?/\byoke\b/i:/\bcam\b/i;
  const scene=drawing(identified.test(p.title)?clean(p.title,name):name,[
    clean(p.intro,slot?"The crank pin sits at the right end of its orbit. The slot is vertical.":"The shaft is offset from the center of the circular cam."),
    slot?"The pin slides down the slot. Its leftward movement carries the entire yoke to the left.":
      "As the disk turns, its center rises. The top of the disk slides along the flat face and pushes the follower upward.",
    slot?"The pin climbs back up the slot while the yoke keeps moving left. At the far left the yoke reverses.":
      "The cam center rises directly above the shaft. The follower reaches the top of its stroke.",
    slot?"On the return stroke the pin moves right and up. The guide lets the rod follow only the horizontal motion.":
      "As the high side turns away, a return load keeps the follower against the disk. The follower moves down.",
    (slot?"The pin returns to the right. ":"The follower returns to its lowest position. ")+
      clean(p.application,"One revolution produces one complete return cycle.")
  ],p.paper);
  const color=(s:string)=>silhouetteInk(s,p.paper);
  const [drive,slider,accent,frame]=[p.drive,p.slider,p.accent,p.frame].map(color);
  const cx=slot?163:240,cy=slot?132:166,r=slot?10:36;
  const saw=slot && /\b(?:saw|sawing)\b/i.test(prompt);
  const tool=saw?"Saw blade":
    !slot && /\bstamping\b/i.test(prompt)?"Stamping head":
    p.toolName && !hasReading(p.toolName)?p.toolName:"Working head";
  const names=slot?["Crank","Crank pin","Slotted yoke","Output rod",tool]:
    ["Shaft","Eccentric cam","Flat follower","Guided rod",tool];
  const housing=fit("housing",p.housing,slot?62:80,45,slot?284:320,173);
  const size=slot?38:29;
  const inset=fit("engraving",p.engraving,cx-size/2,cy-size/2,size,size);
  const head=slot?fit("head",p.head,326,saw?116:108,saw?29:103,saw?32:48,"left"):
    fit("head",p.head,189,55,102,23,"bottom");
  const views=["Overview",p.view==="overview"?"Overview":p.view==="travel"?"Stroke":"Contact","Reversal","Return","Overview"];
  // A contact shot follows the sliding point, a travel shot follows the
  // output. Keep the return and the next shot continuous at every cut.
  const pose=(i:number,t:number)=>{
    if(i===0)return [0,0,1];
    const {x,y,dx,dy}=slidePose(kind,i,t,p.stroke==="short");
    const z=i===1?(p.view==="overview"?1:p.view==="travel"?1.35:slot?1.71:1.85):
      i===2?(slot?1.22:1.12):i===3?(slot?1.32:1.34):1;
    if(z===1)return [0,0,1];
    const contact=i===1 && p.view==="contact";
    const fx=contact?cx+x:slot?(i===2?217:283)+dx:cx;
    const fy=contact?cy+y-(slot?0:r):slot?cy:i===2?127:105+dy;
    return [(240-fx)*z,(130-fy)*z,z];
  };
  for(const [i,marks] of scene.frames.entries()){
    const draw=pen(marks);
    const path=(key:string,d:string,c:string,w=0)=>draw.path("story-"+key,d,c,w);
    path("housing",p.finish==="linework"?traceOutline(housing):housing,frame,p.finish==="linework"?1.4:0);
    if(slot)path("crank",disc(cx,cy,59)+disc(cx-36,cy,12)+disc(cx,cy-37,8)+disc(cx,cy+37,8),drive);
    const rotor=slot?"crank":"disk";
    if(!slot)path(rotor,disc(cx,cy,r),drive);
    path("inlay",inset,legibleInk(accent,drive));
    path("hub",disc(cx,cy,6),accent);
    if(slot){
      path("rod","M179 125L329 125L329 139L179 139Z",slider);
      path("guide","M242 106L272 106L272 125L242 125ZM242 139L272 139L272 158L242 158Z",frame);
      path("shoe","M141 78L185 78L185 186L141 186ZM153 88L173 88L173 176L153 176Z",slider);
      path("pin",disc(cx,cy,r),legibleInk(accent,drive));
      if(saw){
        const teeth=Array.from({length:11},(_,j)=>"L"+(423-j*7)+" 145L"+(421-j*7)+" 139").join("");
        path("blade","M327 125L429 125L429 139"+teeth+"L327 139Z",legibleInk(drive,p.paper));
      }
      path("head",head,accent);
    }else{
      path("rod","M232 76L248 76L248 125L232 125Z",slider);
      path("guide","M196 95L232 95L232 100L196 100ZM248 95L284 95L284 100L248 100Z",frame);
      path("shoe","M181 119L299 119L299 130L181 130Z",slider);
      path("head",head,accent);
    }
    const members=marks.map(m=>m[1]);
    const focus=(slot?["crank","pin","shoe","rod",saw?"blade":"head"]:["hub","disk","shoe","rod","head"])[i];
    draw.text("take-"+i,68,13,"0"+(i+1)+"   /   "+views[i],slider,9);
    draw.line("rule",140,13,308,13,slider,.8);
    draw.text("subject-"+i+"-"+focus,390,13,names[i],drive,10);
    const start=pose(Math.max(0,i-1),1);
    move(scene,i,{members,pivot:[240,130]},t=>{
      const end=pose(i,t),v=Math.min(1,t/(i===4?1:.58));
      const u=v*v*(3-2*v),at=(j:number)=>start[j]+u*(end[j]-start[j]);
      return [at(0),at(1),0,at(2)];
    });
    for(const id of [rotor,"inlay",...(slot?["pin"]:[]),"shoe","rod","head",...(saw?["blade"]:[])]){
      move(scene,i,{id:"story-"+id},t=>{
        const {x,y,dx,dy,angle}=slidePose(kind,i,t,p.stroke==="short");
        if(id==="pin")return [x,y,0];
        if(id===rotor || id==="inlay")return [slot?0:x,slot?0:y,angle];
        return [dx,dy,0];
      });
    }
  }
  const checked=checkStudio(scene);
  if("error" in checked)throw new ContactError(checked.error);
  const issue=drawingIssue(checked.data);
  if(issue)throw new ContactError(issue);
  return checked.data;
}
