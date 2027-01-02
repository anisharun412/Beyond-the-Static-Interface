import {z} from "zod";
import {beltPath,driveKind,outsideBelt,transmission,type Coupling} from "./transmission.ts";
import {incline,inclineMotion,inclinedQuestion} from "./inclined-contact.ts";
import {passage,passageCaptions,passageMotion,passageQuestion} from "./flow-passage.ts";
import {luminance,type Studio} from "@ls/catalog";
import type {ModelRun} from "@ls/simulation";
import {drawing,pen,round} from "./art.ts";
import {composeFilm,extent,type Hinge} from "./film-composition.ts";
import {fallingStream,groundTravel,openStream,travelGuides} from "./motion-story.ts";
import {slidingOutlet,slideOutlet,outletGuide} from "./relationships.ts";
import {anchorLayer,constrainFlow,groundRider,hingeBracket,jointAnchor,resolveArrivals,supportBraces,walkPaint} from "./spatial-constraints.ts";
import {legibleInk,silhouetteInk} from "./visual-critic.ts";
import {AssemblyError,reviewAssembly} from "./assembly-review.ts";
import {relate,opposedQuestion,checkOpposition,seatSpring,springStop,stopGuide} from "./relationships.ts";
import {linearMode,linearLayout,linearSchema,springReturn} from "./linear-drive.ts";
import {drawSight,interruptedPath,sightGuide,solveSight,type Sight} from "./sight-line.ts";
import {crossing,relations,RelationError,sweptOverlap,type Relation} from "./scene-relations.ts";
import {normalizeRectangle,rectanglePath} from "./rectangle.ts";
import {parsePath} from "./local-path.ts";
import {normalizeSignalArt,signalFilm,signalQuestion,signalTool} from "./signal-film.ts";
import {railContact,sliderQuestion} from "./sweep.ts";
import {storyboardFilm,storyboardTool,StoryError} from "./storyboard.ts";
import {axialQuestion} from "./axial-span.ts";
import {rotaryIntent,rotaryFilm,rotaryTool,RotaryError} from "./rotary-slide.ts";
import {ContactError,compressionQuestion} from "./compression.ts";
import {reviewRelations} from "./scene-criticism.ts";
import {indexedRequest,indexing,indexMotion,type Indexing} from "./indexed-motion.ts";
import {asksRounded,roundEnd,profile as tipProfile} from "./tip-profile.ts";
import {grade,straightFace,groundGrade,elevationGuide} from "./straight-face.ts";
import {travelOrder,orderTravel,checkOrder,groundCrossing,translationOnly,sustainedContact} from "./travel-order.ts";
export {springReturn} from "./linear-drive.ts";

const id=z.string().regex(/^[a-zA-Z][\w-]{0,17}$/);
const color=z.string().regex(/^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/);
const coord=z.number().min(-480).max(960);
const size=z.number().min(2).max(600);
const box=z.tuple([coord,coord,size,size]);
const unit=z.number().min(0).max(100);
const point=z.tuple([unit,unit]);
const path=z.string().trim().min(1).max(240).regex(/^[MLHVCQAZ0-9.,\s+-]+$/i);
const part=z.strictObject({
  feature:z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,5}$/).optional(),
  path,color,stroke:z.number().min(0).max(10).optional(),
  morph:path.optional().describe("End contour with the same command sequence and number of points.")
});
const joint=z.strictObject({from:id,to:id,a:point,b:point,color,spring:z.boolean().optional()});
const tether=z.strictObject({support:id,load:id});
const contact=z.strictObject({fixed:id,moving:id,a:point,b:point,closed:z.array(z.boolean()).min(3).max(6)});
const actor=z.strictObject({
  id,label:z.string().trim().min(1).max(18).regex(/^[^\r\n{}]+$/).optional(),
  box:box.describe("World rectangle [left,top,width,height] at progress zero."),
  to:box.optional().describe("World rectangle at progress one."),
  parts:z.array(part).min(1).max(8)
});
const axis=z.strictObject({
  pivot:point,angles:z.array(z.number().min(-720).max(720)).min(3).max(6),
  repeat:z.number().int().min(2).max(8).optional()
});
const centers=z.array(z.tuple([coord,coord])).min(3).max(6);
const rig=z.strictObject({
  actors:z.array(actor.extend({
    follow:id.optional().describe("Inherit the translation of this actor, keeping the initial offset."),
    pinTo:z.strictObject({target:id,at:point,self:point}).optional()
      .describe("Align self on this piece to at on the target, both in local 0..100 coordinates. Keep them joined."),
    dock:z.strictObject({target:id,side:z.enum(["left","right","top","bottom"]),
      gaps:z.array(z.number().min(0).max(400)).min(3).max(6)
    }).optional().describe("Align filled faces on this side of the target. One world gap per cue, zero touches. Overrides initial x,y."),
    turn:axis.optional(),centers:centers.optional(),
    signal:z.string().regex(/^[a-zA-Z]\w{0,19}$/).optional(),
    poses:z.array(z.number().min(0).max(1)).min(2).max(8).optional()
  })).min(2).max(7),
  joints:z.array(joint).max(7).optional(),
  suspension:tether.optional(),contact:contact.optional(),
  shots:z.array(id).max(8).optional(),paper:color.optional().describe("Choose the ground for this illustration. Try warm drafting paper with dark ink, a rich single-hue cutaway, or a dark field with luminous accents. Keep silhouettes distinct.")
});
export const measuredRig=rig.omit({contact:true}).extend({
  actors:z.array(rig.shape.actors.element.omit({poses:true,turn:true,centers:true,follow:true,dock:true,pinTo:true})).min(2).max(7)
});
const story=z.strictObject({
  title:z.string().trim().min(1).max(70),
  steps:z.array(z.string().trim().min(1).max(200)).min(3).max(6),
  rig:rig.extend({actors:z.array(rig.shape.actors.element.omit({signal:true})).min(2).max(7)})
});
// For fixed axes expose only fields that can be combined safely. Keep the
// director in control of silhouettes, paint order, reaction paths and shots.
const axisPart=part.omit({morph:true}).extend({
  path:path.optional(),circle:z.tuple([unit,unit,z.number().positive().max(50)]).optional(),
  hatch:z.tuple([unit,unit,unit,unit,z.number().int().min(2).max(9),z.number().min(-50).max(50)]).optional(),
  rect:z.tuple([unit,unit,unit,unit]).optional(),
  radius:z.number().min(0).max(50).optional()
});
const axisScene=story.omit({rig:true}).extend({
  actors:z.array(actor.omit({to:true}).extend({
    parts:z.array(axisPart).min(1).max(8),turn:axis.optional(),centers:centers.optional(),
    stops:z.array(z.strictObject({actor:id,at:point})).min(3).max(6).optional()
      .describe("Instead of centers, one target per caption. Use an actor id and local [x,y] on its surface."),
    mount:z.strictObject({axis:id,at:point}).optional()
  })).min(2).max(6),paper:color.optional(),shots:z.array(id).max(6).optional()
});
// The fixed and moving local attachment points describe the same world
// point. A hinge therefore needs just one world box and the arm dimensions.
const piece=actor.pick({label:true}).extend({parts:z.array(axisPart).min(1).max(8)});
const hingeScene=story.omit({rig:true}).extend({
  support:piece.extend({box,at:point}),
  arm:piece.extend({width:size,height:size,pivot:point,angles:axis.shape.angles}),
  surroundings:z.array(piece.extend({box,centers:centers.optional(),
    role:z.enum(["surface","rider","scenery"]).optional()})).max(4).optional(),
  paper:color.optional()
});
// Contact is a constraint. Asking for a box and a second coordinate
// per pose creates conflicting definitions of the supporting plane.
const crossingScene=hingeScene.omit({surroundings:true}).extend({
  surface:piece.pick({label:true}).extend({y:coord,color,edge:color.optional()}),
  rider:piece.extend({width:size,height:size,x:z.array(coord).min(3).max(6)})
});
// Make the choice of outline explicit in the provider contract. Keep the
// local decoder tolerant of equivalent tagged shapes from other clients.
const paint=axisPart.pick({color:true,stroke:true,feature:true});
const simpleShapes=[
  paint.extend({rect:axisPart.shape.rect.unwrap()}),
  paint.extend({circle:axisPart.shape.circle.unwrap()}),
  paint.extend({hatch:axisPart.shape.hatch.unwrap()})
] as const;
const oneOutline=z.union([...simpleShapes,paint.extend({path})]);
const illustratedParts=z.array(oneOutline).min(1).max(8);
const crossingTool=crossingScene.extend({
  steps:story.shape.steps.length(4),
  support:hingeScene.shape.support.extend({parts:illustratedParts}),
  arm:hingeScene.shape.arm.extend({angles:axis.shape.angles.length(4),parts:illustratedParts}),
  rider:crossingScene.shape.rider.extend({x:z.array(coord).length(4),parts:illustratedParts})
});
export const crossingGuide='Illustrate a hinged mechanism in side elevation. Use a 480x240 world with y down. Give title and four short steps. Four objects: support, arm, surface, rider. Support box is [left,top,width,height] and at is a LOCAL hinge point [x,y]. Arm has width, height, local pivot [x,y], and angles in clockwise degrees, one per step. Draw arm pointing right, negative angles raise it. Compiler joins the pivots. Surface only needs top y, hex color, optional edge color and label. Rider has width, height and x (four WORLD horizontal center positions). Keep it in place until the arm is open, move while open and clear the arm before closing. The compiler aligns it to the surface. Give each role a short specific label using the requested nouns. In captions write the literal tokens [arm], [rider], [surface], [support] in place of their names, e.g. The [arm] lifts as the [rider] waits. Keep the same subject throughout. Describe its actual motion on this surface. For example, a vessel sails through the gap. Give support, arm and rider 2-5 original layered parts each. Each part has hex color and ONE shape: rect [left,top,width,height], circle [cx,cy,r] or path M L Q C Z. Local points including controls and shape extents must fit 0..100. Layer silhouettes, trim and highlights. No code or extra fields.';
export const hingedQuestion=(s:string)=>/\b(?:hinged?|pivoting arm|swing gate|lever|boom gate|drawbridge|flap)\b/i.test(s);
export const hingeGuide="Illustrate a hinged mechanism. Give title and four short steps, support, arm and optional surroundings. WORLD 480x240, y down. Give the fixed support box [left,top,width,height] and at [localX,localY]. For the arm give width and height in world units, pivot [localX,localY] and four absolute clockwise angles in degrees. Draw the arm horizontal pointing right. Negative angles raise it. The compiler joins the two pivots, draws a bearing and follows the action. Every piece has parts. Use ONE shape per part in LOCAL 0..100 units: rect [left,top,width,height] or path M L H V Q C Z or circle [cx,cy,r]. Each part needs hex color. Omit stroke for fill. Layer original silhouettes, stripes, joints and highlights. Keep the arm and support solid at the pivot. Place any travelling subject in surroundings with box and four world centers. Keep labels under 16 characters. No ids, code, extra fields or layout instructions.";
export const needsSurface=(s:string)=>/\b(?:sailboat|boat|vessel|vehicle|car|truck|train|conveyor belt|roller conveyor)\b/i.test(s) &&
  /\b(?:admit|passes|through|pass|conveyor|crosses|drawbridge|parking|let|release)\b/i.test(s);
function mountedAxis(input:unknown,contactRequired:boolean){
  if(input && typeof input==="object" && (Object.hasOwn(input,"surface") || Object.hasOwn(input,"rider"))){
    const {surface,rider,...scene}=crossingScene.parse(input);
    const {x,width,height,...paint}=rider;
    if(x.length!==scene.steps.length)throw Error("Invalid crossing");
    const parts=[{rect:[0,0,100,100],color:surface.color}];
    if(surface.edge)parts.push({rect:[0,0,100,8],color:surface.edge});
    input={...scene,surroundings:[
      {role:"surface",label:surface.label,box:[0,surface.y,480,Math.max(12,Math.min(80,240-surface.y))],parts},
      {role:"rider",...paint,box:[0,0,width,height],centers:x.map(u=>[u,surface.y])}
    ]};
  }
  const {title,steps,support,arm,surroundings=[],paper}=hingeScene.parse(input);
  const [x,y]=pin(support.box,support.at);
  const {pivot,width,height,angles,...body}=arm;
  const {at,...post}=support;
  // A background authored after the vehicle would erase it on every
  // frame. Give each travel layer its original identity before sorting.
  const roles=surroundings.map(a=>a.role??(a.centers?undefined:
    /\b(water|waterline|river|canal|road|roadway|lane|track|belt|conveyor|rail|runway)\b/i.test(a.label??"")?"surface":undefined));
  const travel=surroundings.filter(a=>a.centers);
  if(roles.includes("surface") && !roles.includes("rider") && travel.length===1 &&
      !travel[0].role)roles[surroundings.indexOf(travel[0])]="rider";
  const grounded=roles.includes("rider");
  if((contactRequired || grounded || surroundings.some(a=>a.role==="surface")) &&
    (roles.filter(r=>r==="surface").length!==1 || roles.filter(r=>r==="rider").length!==1))
    throw Error("Missing surface pair");
  const context=surroundings.map(({role,...a},i)=>{
    const name=roles[i];
    const id=grounded && (name==="surface" || name==="rider")?name:"layer"+i;
    if((id==="surface" && a.centers) || (id==="rider" && !a.centers))throw Error("Missing surface pair");
    return {...a,id};
  });
  const order=(a:typeof context[number])=>a.centers?2:a.id==="surface"?1:0;
  context.sort((a,b)=>order(a)-order(b));
  return {title,steps,paper,actors:[
    ...context,{...post,id:"support"},
    {...body,id:"arm",box:[x-width*pivot[0]/100,y-height*pivot[1]/100,width,height],turn:{pivot,angles}}
  ],shots:steps.map((_,i)=>!i || i===steps.length-1?"wide":i===1?"support":"arm")};
}
export const axisGuide="Compose one cinematic cutaway. Use 4 short steps and 3-5 actors in paint order. Actor id is short, box=[left,top,width,height] in a 480x240 WORLD. Each part uses hex color and ONE local shape: rect [left,top,width,height], circle [cx,cy,r] or path M L H V Q C Z. All LOCAL coordinates including control points must fit 0..100. Stroke omitted means fill. Limit to 10 parts total. Use original silhouettes, material bands and highlights. Give the turning actor turn:{pivot:[x,y],angles:[a,b,c,d]} using LOCAL pivot and clockwise degrees per cue. Raising a rightward arm uses negative angles. Mount the stationary support on this pivot using mount:{axis:turningActorId,at:[localX,localY]} on the SUPPORT. For rotating blades use a square box, pivot [50,50], draw ONE blade first and set turn.repeat. Mount the inlet or hub at [50,50] on this same axis. Omit separate pivot dots. To show a consequence use a separate actor with centers (4 WORLD centers, one per cue). Keep water or tracer marks small. Use shots wide, detail actor ids, wide. No code.";
// Canonicalize only redundant shape tags and absent optional paint fields.
// Never drop unknown instructions, damaged contours or competing shapes.
function normalizePart(value:unknown){
  if(!value || typeof value!=="object" || Array.isArray(value))return value;
  const p:Record<string,unknown>={...value};
  for(const k of ["rect","circle","path","hatch","stroke","feature","radius"])if(p[k]===null)delete p[k];
  const tag=p.type??p.kind??p.shape;
  // Accept an unambiguous SVG line style while keeping fills independent.
  // A filled and stroked outline needs two layers, so leave that case invalid.
  if(typeof p.stroke==="string" && typeof p.strokeWidth==="number" && p.strokeWidth>0 &&
    p.color===undefined && (p.fill===undefined || p.fill==="none")){
    p.color=p.stroke;p.stroke=p.strokeWidth;delete p.strokeWidth;delete p.fill;
  }
  if((tag==="path" || tag===undefined) && typeof p.d==="string" && p.path===undefined){
    p.path=p.d;delete p.d;
  }
  if(tag==="rect" && p.width===undefined && p.height===undefined &&
    typeof p.w==="number" && typeof p.h==="number"){
    p.width=p.w;p.height=p.h;delete p.w;delete p.h;
  }
  // Some tool clients serialize the tagged shape as explicit fields.
  // Consume a complete set only. Extra fields still fail strict parsing.
  const fields=tag==="rect"?["x","y","width","height"]:tag==="circle"?["cx","cy","r"]:[];
  if(fields.length && !Object.hasOwn(p,String(tag)) && fields.every(k=>typeof p[k]==="number")){
    p[String(tag)]=fields.map(k=>p[k]);
    for(const k of fields)delete p[k];
  }
  if(p.rect!==undefined)normalizeRectangle(p);
  for(const k of ["type","kind","shape"]){
    const tag=p[k];
    if(typeof tag==="string" && ["rect","circle","path","hatch"].includes(tag) && Object.hasOwn(p,tag))delete p[k];
  }
  if(typeof p.fill==="string" && !p.stroke && (p.color===undefined || p.color===p.fill)){
    p.color=p.fill;delete p.fill;
  }
  if(typeof p.color==="string" && /^[\da-fA-F]{3}(?:[\da-fA-F]{3})?$/.test(p.color))p.color="#"+p.color;
  return p;
}
function normalizePiece(value:unknown){
  if(!value || typeof value!=="object" || Array.isArray(value))return value;
  const p:Record<string,unknown>={...value};
  if(Array.isArray(p.parts) && p.parts.length<=8)p.parts=p.parts.map(normalizePart);
  for(const k of ["label","centers","mount","turn","stops","to","poses","follow","dock","pinTo"])if(p[k]===null)delete p[k];
  return p;
}
// The director authors every outline. Express the common axis and
// discharge in relative terms instead of requiring five mutually
// consistent world boxes and a separate route from the model.
const treatment=z.enum(["alloy","section","luminous","flat"]).optional();
const discharge=story.omit({rig:true}).extend({
  finish:treatment,shots:z.array(z.enum(["wide","rotor","casing","inlet","outlet","tracer"])).length(4).optional(),
  steps:story.shape.steps.length(4),
  casing:piece,inlet:piece,
  rotor:piece.extend({angles:axis.shape.angles.length(4),repeat:z.number().int().min(2).max(8)}),
  outlet:piece.extend({side:z.enum(["left","right","top","bottom"]),
    offset:z.number().min(-50).max(50).optional(),length:z.number().min(90).max(180).optional(),
    thickness:z.number().min(30).max(60).optional()}),
  tracer:color,paper:color.optional()
});
// The spiral and its tangential port are solved as a pair. Only ask
// the artist for paint and labels there, retaining full rotor and inlet art.
const collectorScene=discharge.extend({
  casing:piece.pick({label:true}).extend({shell:color,well:color}),
  outlet:discharge.shape.outlet.pick({label:true,side:true,length:true}).extend({channel:color,rim:color})
});
function hasVolute(prompt:string){
  return /\b(?:volute|centrifugal pumps?)\b/i.test(prompt) && !/\b(?:without (?:a )?volute|diffuser pump)\b/i.test(prompt);
}
export function dischargeQuestion(s:string){
  if(/\b(?:closed|blocked|multiple|reverse|backflow|without|not|shut[- ]?off|axial[- ]flow|cavitati\w*|stall\w*|compare)\b/i.test(s))return false;
  const explicit=/\b(?:rotor|impeller|blower)\b/i.test(s) &&
    /\b(?:through|to|towards?|into)\s+(?:(?:an?|the|its)\s+)?outlet\b/i.test(s);
  // A volute or centrifugal machine implies an inlet-to-rim flow even
  // when the question describes energy conversion instead of an outlet.
  const radial=/\b(?:centrifugal|radial[- ]flow)\s+(?:pumps?|blowers?|compressors?|fans?)\b/i.test(s) ||
    (/\bimpeller\b/i.test(s) && /\b(?:volute|diffuser|radial flow)\b/i.test(s));
  return explicit || (radial && /\b(?:works?|operat\w*|flow\w*|energy|pressure|velocity|outward|discharge\w*)\b/i.test(s));
}
export const dischargeGuide="Illustrate a centrifugal flow cutaway. Supply four short causal steps in order: at the inlet, gaining speed between blades, moving outward near the rim, passing through the outlet. Only name the outlet in step four and use the phrase through the outlet once. Use the same noun for the traveller. Each piece has a short label and original parts, each with color and ONE local shape: circle [cx,cy,r], rect [x,y,width,height] or path M L Q C Z. All points and extents within 0..100. Draw a layered casing with solid base circle [50,50,50] and contrasting inner well. For rotor draw ONE large curved filled blade path from near [50,50] to the edge. Include rotor.repeat and four increasing clockwise angles. Inlet is a small concentric disc. Outlet is a duct with filled base rect [0,0,100,100], edge bands and a side of your choice. Offset shifts it across the rim. Tracer is just a bright hex color. Compiler fits the rotor, docks the outlet and routes the particle. No boxes, coordinates outside parts or extra fields.";
export function flowBrief(prompt:string){
  if(!hasVolute(prompt))return dischargeGuide;
  return "Direct one pump cutaway. The compiler builds the widening volute and docks its outlet. "+
    "Give casing only shell and well hex colors and a short label. Give outlet only side, channel and rim hex colors and a short label. "+
    "Choose tracer as a bright hex color. Author rotor.parts with one broad, closed swept blade path from near [50,50] to the rim using M Q L Z, color contrasting with well. "+
    "Use rotor.repeat and four increasing clockwise angles. Inlet.parts uses a central circle [50,50,45] and color. All local points within 0..100. "+
    "Four brief steps: entry at inlet, gaining speed between blades, moving outward to the rim, pressure recovery and discharge. Only step four says through the outlet. Avoid claims about initial energy or speed.";
}
// Build the collecting channel in the shaft's coordinate system. The
// outward tangent at the tongue must follow the authored spin. Eight
// quadratic spans preserve the path budget in a rotated or mirrored view.
function collector(vertical:boolean,sign:number,spin:number,length:number){
  const [ux,uy]=vertical?[0,sign]:[sign,0];
  const [vx,vy]=[uy*spin,-ux*spin];
  const world=(a:number,b:number)=>[240+a*ux+b*vx,120+a*uy+b*vy];
  const spiral=(inset:number)=>{
    const point=(k:number)=>{
      const angle=k*Math.PI/4;
      const r=(42+ k-inset)/(Number.isInteger(k)?1:Math.cos(Math.PI/8));
      const a=r*Math.sin(angle),b=r*Math.cos(angle);
      return [ux*a+vx*b,uy*a+vy*b].map(n=>Math.round(50+n)).join(" ");
    };
    let path="M"+point(0);
    for(let k=1;k<=8;k++)path+="Q"+point(k-.5)+" "+point(k);
    return path+"Z";
  };
  const [x,y]=world(length/2-5,90),[w,h]=vertical?[20,length]:[length,20];
  const band=(n:number)=>vertical?[n,0,8,100]:[0,n,100,8];
  return {spiral,band,box:[x-w/2,y-h/2,w,h],
    centers:[world(0,0),world(-28,33),world(0,80),[x,y]]};
}
function dischargeAxis(plan:Record<string,unknown>,details:AxisDetails){
  const compact=details.volute && plan.casing && typeof plan.casing==="object" && "well" in plan.casing;
  const parsed=compact?collectorScene.parse(plan):discharge.parse(plan);
  const {title,steps,inlet,rotor,tracer,paper,finish,shots=["wide","rotor","tracer","wide"]}=parsed;
  details.finish=finish;
  if(!/\bthrough (?:the |an? )?outlet\b/i.test(steps.at(-1)!) ||
      steps.slice(0,-1).some(s=>/\b(?:through|into|reaches|at) (?:the |an? )?outlet\b/i.test(s)))
    throw Error("Missing arrival");
  const {side,length=134}=parsed.outlet;
  const {angles,repeat,...wheel}=rotor;
  const vertical=side==="top" || side==="bottom";
  const sign=side==="left" || side==="top"?-1:1;
  if(details.volute){
    const {spiral,band,box,centers}=collector(vertical,sign,Math.sign(angles[3]-angles[0])||1,length);
    const {casing,outlet:duct}=parsed;
    const shell="shell" in casing?casing.shell:casing.parts[0].color;
    const well="well" in casing?casing.well:casing.parts[1]?.color??shell;
    const channel=silhouetteInk("channel" in duct?duct.channel:duct.parts[0].color,well);
    const rim=legibleInk("rim" in duct?duct.rim:duct.parts[1]?.color??shell,channel);
    return {title,steps,paper,shots,actors:[
      {id:"casing",label:casing.label,box:[140,20,200,200],parts:[
        {path:spiral(0),color:rim},{path:spiral(1),color:channel},
        {circle:[50,50,40],color:shell},{circle:[50,50,39],color:well}]},
      {...wheel,id:"rotor",box:[160,40,160,160],turn:{pivot:[50,50],repeat,angles}},
      {...inlet,id:"inlet",box:[222,102,36,36]},
      {id:"outlet",label:duct.label,box,parts:[{rect:[0,0,100,100],color:channel},
        {rect:band(0),color:rim},{rect:band(92),color:rim}]},
      {id:"tracer",box:[0,0,14,14],centers,parts:[{circle:[50,50,45],color:tracer}]}
    ]};
  }
  const {casing,outlet}=parsed;
  if(!("parts" in casing && "parts" in outlet))throw Error("Invalid flow geometry");
  const {offset=0,thickness=42,label,parts}=outlet;
  const duct={label,parts};
  // The mouth begins inside the 100-unit chamber and the duct
  // extends past it even for the shortest permitted length.
  const project=(r:number,d:number)=>vertical?[240+d,120+r*sign]:[240+r*sign,120+d];
  const distance=69+length/2;
  const [x,y]=project(distance,offset);
  const [w,h]=vertical?[thickness,length]:[length,thickness];
  const spin=Math.sign(angles[3]-angles[0])*(vertical?1:-1)*sign;
  const via=project(36,offset*.4+spin*32),mouth=project(Math.sqrt(80**2-offset**2),offset);
  return {title,steps,paper,shots,actors:[
    {...casing,id:"casing",box:[140,20,200,200]},
    {...wheel,id:"rotor",box:[160,40,160,160],turn:{pivot:[50,50],repeat,angles}},
    {...inlet,id:"inlet",box:[222,102,36,36]},
    {...duct,id:"outlet",box:[x-w/2,y-h/2,w,h]},
    {id:"tracer",box:[0,0,14,14],centers:[[240,120],via,mouth,[x,y]],parts:[{circle:[50,50,45],color:tracer}]}
  ]};
}
class ArtworkError extends Error {
  actorIndex:number;
  partIndex:number;
  constructor(issue:unknown,actorIndex:number,partIndex:number){
    super(issue instanceof Error?issue.message:"Invalid local contour");
    this.actorIndex=actorIndex;
    this.partIndex=partIndex;
  }
}
function outlineLayers(a:{box:Box;parts:(z.infer<typeof axisPart> & {morph?:string})[]},index:number){
  return a.parts.map((p,j)=>{
    try{return outlinePart(p,a.box);}
    catch(error){throw new ArtworkError(error,index,j);}
  });
}
function outlinePart({circle,path,rect,hatch,radius,...ink}:z.infer<typeof axisPart> & {morph?:string},box:Box){
  if(radius!==undefined && !rect)throw Error("Radius requires rectangle");
  if([path,rect,circle,hatch].filter(Boolean).length!==1)throw Error("Choose one outline");
  if(path)return {...ink,path};
  if(hatch){
    const [x,y,width,height,count,lean]=hatch;
    if(!width || !height || x+width>104 || y+height>104 || ink.morph)throw Error("Invalid hatch");
    const left=Math.min(x,100-width),top=Math.min(y,100-height);
    const dx=width*lean/100;
    const line=Array.from({length:count},(_,i)=>{
      const start=left+Math.max(0,-dx)+(width-Math.abs(dx))*i/(count-1);
      return "M"+round(start)+" "+round(top)+" L"+round(start+dx)+" "+round(top+height);
    });
    return {...ink,path:line.join(" "),stroke:ink.stroke || 1.25};
  }
  if(rect)return {...ink,path:rectanglePath(rect,radius)};
  if(!circle)throw Error("Choose one outline");
  const [cx,cy,r]=circle;
  // Radius is a percentage of the shorter side. The path below lives in
  // local units, so undo the actor's anisotropic scale before fitting it.
  const [, ,w,h]=box,short=Math.min(w,h),rx=r*short/w,ry=r*short/h;
  const x=Math.max(rx,Math.min(cx,100-rx)),y=Math.max(ry,Math.min(cy,100-ry));
  if(Math.abs(x-cx)>4 || Math.abs(y-cy)>4)throw Error("Circle outside box");
  const u=.55228475*rx,v=.55228475*ry;
  const outline=[[x,y-ry],[x+u,y-ry,x+rx,y-v,x+rx,y],[x+rx,y+v,x+u,y+ry,x,y+ry],
    [x-u,y+ry,x-rx,y+v,x-rx,y],[x-rx,y-v,x-u,y-ry,x,y-ry]];
  return {...ink,path:outline.map((p,i)=>(i?"C":"M")+p.map(round).join(" ")).join(" ")+" Z"};

}

// General mechanisms and rotary actors share the same checked primitives.
// Numeric model bindings retain the stricter measuredRig contract.
const illustratedRig=story.shape.rig.extend({
  actors:z.array(story.shape.rig.shape.actors.element.extend({
    parts:z.array(axisPart.extend({morph:part.shape.morph})).min(1).max(8)
  })).min(2).max(7)
});
const illustratedStory=story.extend({rig:illustratedRig});
// Require an actual outline in the provider schema. Decode equivalent
// spellings separately so strict tagged clients and older rigs still work.
const freeTool=illustratedStory.extend({rig:illustratedRig.extend({
  trail:id.optional(),
  indexing:indexing.optional(),
  constraints:relations.optional(),
  actors:z.array(illustratedRig.shape.actors.element.extend({
    parts:z.array(z.union([...simpleShapes,paint.extend({path,morph:part.shape.morph})])).min(1).max(8)
  })).min(2).max(7)
})});
const detail=z.array(oneOutline).min(1).max(4);
const fixedActor=actor.pick({id:true,label:true,box:true}).extend({parts:illustratedParts});
// Keep a single representation of travel in the translation tool. It
// lowers to the existing rig, including the shared attachment graph.
// Describe paint once, keeping the exactly-one-shape invariant in
// outlinePart. Repeating a union per actor made small models mix tags.
const slidePart=axisPart.omit({hatch:true}).extend({
  rect:z.array(unit).length(4).optional().describe("Local x,y,width,height. Positive size. x+width and y+height <=100."),
  radius:axisPart.shape.radius.describe("Optional corner rounding for rect only.")
}).describe("One shape only. Omit stroke for solid material.");
const slidingStory=story.omit({rig:true}).extend({steps:story.shape.steps.length(4),
  rig:rig.pick({paper:true,shots:true,joints:true}).extend({constraints:relations.optional(),trail:id.optional(),
    actors:z.array(fixedActor.extend({centers:centers.length(4).optional(),follow:id.optional(),
      parts:z.array(slidePart).min(1).max(8)
    })).min(2).max(7)})});
const sightScene=story.omit({rig:true}).extend({steps:story.shape.steps.length(4),
  rig:rig.pick({paper:true,shots:true}).extend({
    sight:z.strictObject({from:id,to:id,blocker:id,carrier:id}),
    actors:z.array(fixedActor).length(4)})});
const outletScene=story.omit({rig:true}).extend({steps:story.shape.steps.length(4),
  rig:rig.pick({paper:true,shots:true}).extend({openSide:z.enum(["left","right"]),
    actors:z.array(fixedActor.extend({pinTo:rig.shape.actors.element.shape.pinTo})).min(2).max(7)})});
const valveScene=story.omit({rig:true}).extend({steps:story.shape.steps.length(4),
  rig:rig.pick({paper:true,shots:true}).extend({
    actors:z.array(fixedActor.extend({dock:rig.shape.actors.element.shape.dock})).min(3).max(7),
    joints:z.array(joint.extend({spring:z.literal(true)})).length(1)})});
const passageScene=story.omit({rig:true}).extend({
  steps:story.shape.steps.length(4),passage,paper:color.optional(),
  bladeDetails:detail.optional(),wallDetails:detail.optional()
});
function passageLayout(input:unknown){
  const {title,steps,passage:p,paper,bladeDetails=[],wallDetails=[]}=passageScene.parse(input);
  const {blade,face,stream}=passageMotion(p,paper??"#0a1629");
  const wall=[{rect:[0,0,100,100],color:p.wall},...wallDetails];
  // Reserve both rounded ends. Accent geometry stays on the rigid leaf.
  const edge=blade.pivot[0];
  const inlays=bladeDetails.map(part=>{
    const outline=outlinePart(part,[0,0,blade.width-p.thickness,p.thickness]);
    const commands=parsePath(outline.path,true);
    return {...outline,path:commands.map(({verb,values})=>verb+values.map((v,i)=>
      i%2?v:round(edge+v*(100-2*edge)/100)).join(" ")).join(" ")};
  });
  return {title,steps:passageCaptions(steps,p),paper,support:{at:[50,100],box:[8,30,464,20],parts:wall},
    arm:{...blade,parts:[...face,...inlays]},
    surroundings:[{role:"scenery",box:[8,182,464,20],parts:wall},stream]};
}
export const inclinedScene=story.omit({rig:true}).extend({
  steps:story.shape.steps.length(4),incline,paper:color.optional(),
  trim:detail.optional(),cap:detail.optional()
});
function inclinedLayout(input:unknown,prompt:string){
  const {incline:p,title,steps,paper,trim,cap}=inclinedScene.parse(input);
  for(const [i,line] of steps.entries()){
    const delta=p.progress[i]-p.progress[i-1];
    const wrongLift=delta>0 && /\b(?:follower|roller|shaft) (?:falls|descends|drops|moves down)\b/i.test(line) ||
      delta<0 && /\b(?:follower|roller|shaft) (?:rises|ascends|lifts|moves up)\b/i.test(line);
    const direction=delta>0?p.direction:p.direction==="left"?"right":"left";
    const movement=/\b(?:ramp|wedge|slide) (?:slides|moves|travels|shifts) (?:to the )?(left|right)\b/i.exec(line);
    if(wrongLift || (delta && movement && movement[1].toLowerCase()!==direction))
      steps[i]="As the slide moves "+direction+", the slope under the roller "+(delta>0?"rises":"falls")+". The guide keeps the follower on its vertical axis.";
    else if(!/\b(?:wet|lubrica\w*|oil\w*)\b/i.test(prompt))
      steps[i]=line.replace(/\b(?:wet|lubricated|oiled) (?=contact|surface|ramp|incline|roller)/gi,"");
  }
  const a=inclineMotion(p);
  const markings=trim??[{rect:[0,35,100,30],color:legibleInk(p.accent,p.slide)}];
  const crown=[{rect:[0,0,100,100],color:p.frame},...(cap??[{rect:[6,10,88,20],color:legibleInk(p.accent,p.frame)}])];
  return {title,steps,rig:{paper,shots:["wide","slide","roller","wide"],
    actors:[a.rail,a.slide,{...a.trim,parts:markings},a.shaft,{...a.cap,parts:crown},a.guide,a.roller]}};
}
const returnStory=illustratedStory.extend({rig:illustratedRig.omit({suspension:true,contact:true}).extend({
  actors:z.array(illustratedRig.shape.actors.element.omit({centers:true,turn:true}).extend({
    parts:illustratedParts
  })).min(2).max(7),
  joints:z.array(joint.extend({spring:z.literal(true)})).length(1)
})});
export const returnGuide='Design a cutaway showing a fixed wound coil, a moving flange and a shaft entering the bore. Four steps: rest, pull in, hold, power off and return. Use rig.actors in paint order, each with id, box [left,top,width,height] in 480x240 world and 1-4 layered parts using local 0..100 coordinates. Give the flange dock:{"target":"coil","side":"right","gaps":[84,24,24,84]} using the actual housing id. Draw a thin shaft behind it with follow equal to the flange id, extending through the spring into the bore. No to, poses or separate spring actor. Include one rig.joints item {"from":"coil","to":"flange","spring":true,"a":[100,50],"b":[0,50],"color":"#dce9f5"} with actual ids. The facing edges of filled parts determine spring seats. Explain both seats. Choose original proportions, colors, shot sequence and winding artwork.';
function freeLayout(input:unknown,details:AxisDetails,stop=false,prompt=""){
  if(!input || typeof input!=="object" || !("rig" in input))return input;
  const layout={...input.rig as Record<string,unknown>};
  if(layout.trail!=null)details.trail=id.parse(layout.trail);
  delete layout.trail;
  if(layout.indexing!=null){
    const spec=indexing.parse(layout.indexing);
    if(!spec.mount && /\bspring\b/i.test(prompt) && Array.isArray(layout.actors) &&
      layout.actors.some(a=>a?.id==="mount") && ![spec.actor,spec.target].includes("mount"))spec.mount="mount";
    details.index=spec;
  }
  delete layout.indexing;
  if(layout.constraints===null)delete layout.constraints;
  if(layout.constraints!==undefined){
    details.rules=relations.parse(layout.constraints);
    delete layout.constraints;
    if(layout.suspension || layout.contact || stop || details.sight || details.linear)
      throw Error("Invalid attachment");
  }
  for(const key of ["joints","contact","suspension","shots","paper"])if(layout[key]===null)delete layout[key];
  if(Array.isArray(layout.actors) && layout.actors.length<=7){
    layout.actors=layout.actors.map(normalizePiece);
    const ordered=travelOrder(prompt),slope=sustainedContact(prompt) && grade(prompt);
    if(usesTranslationTool(prompt))for(const a of layout.actors as Record<string,unknown>[]){
      if(!a || !Array.isArray(a.parts) || a.parts.length>8)continue;
      // Expand validated endpoints only when the user specifies timing.
      // The ordinary direction and shared return checks still apply.
      if(ordered && Array.isArray(a.centers) && a.centers.length===2){
        const endpoints=z.tuple([centers.element,centers.element]).safeParse(a.centers);
        if(endpoints.success){
          const [start,end]=endpoints.data;
          a.centers=[start,end,end,start];
        }
      }
      // Canonicalize overlong feature labels to the six-character key
      // budget. prepare() rejects collisions before any frame is drawn.
      for(const p of a.parts){
        if(!p || typeof p!=="object")continue;
        if(typeof p.feature==="string" && /^[a-zA-Z][\w-]{6,31}$/.test(p.feature)){
          const key=p.feature.replace(/[_-]/g,"");
          // Repeated graduations often share their first six characters.
          // Preserve short numeric suffixes. True duplicates still fail.
          const suffix=key.match(/(?<!\d)\d{1,3}$/)?.[0]??"";
          p.feature=key.length>6?key.slice(0,6-suffix.length)+suffix:key;
        }
        // A circular end centered on the bottom edge of a slender stem
        // needs an inset of one physical radius. Only fit the named tip.
        if(slope && asksRounded(prompt) && details.rules?.some(r=>r.kind==="surface" &&
            r.side==="top" && r.actor===a.id) && !p.stroke && Array.isArray(p.circle)){
          const disc=axisPart.shape.circle.unwrap().safeParse(p.circle),bounds=box.safeParse(a.box);
          if(disc.success && bounds.success){
            const [x,y,r]=disc.data,[,,w,h]=bounds.data;
            if(w<=h && y>=90 && y>100-r*w/h)p.circle=[x,100-r*w/h,r];
          }
        }
      }
    }
  }
  const plan=illustratedStory.parse({...input,rig:layout});
  if(details.index){
    const {actor,target,mount}=details.index;
    // The controller owns both cut profiles. External seat badges cannot
    // track the material or override the identity of the active recess.
    const roles=new Set([actor,target,mount,...(plan.rig.joints??[]).flatMap(j=>[j.from,j.to])]);
    const badge=/^(?:notch|seat|recess|groove)[ _-]?[ab12]$/i;
    plan.rig.actors=plan.rig.actors.filter(a=>roles.has(a.id) || !(badge.test(a.id) || badge.test(a.label??"")));
    const stock=plan.rig.actors.find(a=>a.id===target);
    if(stock?.parts[0].rect){
      rectanglePath(stock.parts[0].rect);
      stock.parts[0].rect=[0,0,100,100];
      delete stock.parts[0].radius;
    }
    for(const a of plan.rig.actors)for(const p of a.parts.slice(1)){
      if(!p.rect)continue;
      const [x,y,w,h]=p.rect;
      if(x+w<=115 && y+h<=115)p.rect=[Math.min(x,100-w),Math.min(y,100-h),w,h];
    }
  }
  if(stop)seatSpring(plan.rig.actors,plan.rig.joints??[],plan.steps);
  if(plan.rig.actors.some(a=>a.dock || a.follow || a.pinTo) &&
    (plan.rig.suspension || plan.rig.contact || plan.rig.actors.some(a=>(a.follow || a.dock || a.pinTo) && a.poses)))
    throw Error("Invalid attachment");
  for(const a of plan.rig.actors){
    if(!a.to || a.box[2]*a.to[3]===a.box[3]*a.to[2])continue;
    a.parts.forEach((p,j)=>{
      if(p.circle && !p.morph)details.resizing.set(a.id+":"+j,p);
    });
  }
  return {...plan,rig:{...plan.rig,actors:plan.rig.actors.map((a,i)=>({
    ...a,parts:outlineLayers(a,i).map((part,j)=>{
      // Confine decorative marks to the interior. Only the structural
      // outline defines the bearing face, even for a full-width decal.
      if(!details.linear || a.id.startsWith("rod"))return part;
      const profile=a.id.startsWith("housing")?details.profile:undefined;
      if(!j && !(profile && a.id==="housingB"))return part;
      const commands=parsePath(part.path,true);
      return {...part,path:commands.map(c=>c.verb+c.values.map((n,k)=>{
        const axial=profile && k%2===profile.axis;
        const factor=profile && !axial?profile.width/100:1;
        const value=j?50+(n-50)*.92*factor:n;
        return round(axial && a.id==="housingB"?100-value:value);
      }).join(" ")).join(" ")};
    }),
    poses:a.poses??(a.to && !a.turn && !a.centers && !plan.rig.contact && !plan.rig.suspension?
      plan.steps.map((_,i)=>i/(plan.steps.length-1)):undefined)
  }))}};
}
const wheelFace=piece.extend({
  radius:z.number().min(25).max(95),rim:color,
  parts:z.array(axisPart).min(1).max(4)
});
const driveScene=story.omit({rig:true}).extend({
  finish:treatment,shots:z.array(z.enum(["wide","driver","driven","contact"])).length(4).optional(),
  steps:story.shape.steps.length(4),driver:wheelFace,driven:wheelFace,
  angles:axis.shape.angles.length(4),tilt:z.number().min(-90).max(90),
  gap:z.number().min(30).max(220).optional(),beltColor:color.optional(),paper:color.optional()
});
export function driveGuide(kind:Coupling){
  return "Direct a four-cue illustrated cutaway of two rotating shafts. Give a title and four short causal steps. "+
    (kind==="belt"?"Open belt. Both turn in the same direction. A gap between rims and beltColor are optional.":
      "External rolling contact. The rims touch and the shafts turn in opposite directions. Omit gap and beltColor.")+
    " No slip. The smaller wheel turns faster. Choose radius 25..95 for driver and driven according to the question. "+
    "Set tilt in degrees from the driver to the driven shaft, positive down. Give four absolute clockwise angles for the driver only, starting at zero and ending within 180 degrees. "+
    "Label each wheel. Give rim as hex color and author a distinctive face with 1-4 original parts per wheel. "+
    "Use local 0..100 coordinates for a wheel centered on [50,50]. One shape per part, rect [x,y,width,height], circle [cx,cy,r] or path M L Q C Z. "+
    "Use contrasting materials, asymmetry, apertures, spokes or painted keys. The compiler draws the rims, index marks, bearings and coupling and computes the second motion. "+
    "Direct four shots matching the script. Use contact for the interface, driver or driven to follow a shaft and wide for context. Choose finish alloy for machined surfaces, luminous for highlights, section for cutaways, flat for graphic comparison.";
}
function driveAxis(plan:Record<string,unknown>,kind:Coupling,details:AxisDetails){
  const {title,steps,driver,driven,tilt,gap=120,beltColor="#ffcd75",paper,angles,finish,shots}=driveScene.parse(plan);
  const motion=transmission(kind,driver.radius,driven.radius,tilt,gap,angles);
  details.drive=kind;
  details.finish=finish;
  // Interpolate between shaft centres by the ratio of their radii.
  // For open belts, frame the transmission as a whole instead.
  if(kind==="rolling"){
    const contact=(i:number)=>motion.driver[i]+driver.radius+
      (motion.driven[i]+driven.radius-motion.driver[i]-driver.radius)*driver.radius/(driver.radius+driven.radius);
    details.contact={x:contact(0),y:contact(1)};
  }
  if(kind==="belt")details.belt=beltColor;
  const actors=([driver,driven]).map(({rim,parts,label},i)=>{
    const id=i?"driven":"driver";
    return {id,label:label??(i?"Driven":"Driver"),box:motion[id],
      turn:{pivot:[50,50],angles:i?motion.output:angles},
      parts:[{circle:[50,50,50],color:rim},...parts]};
  });
  return {title,steps,paper,shots:shots?.map(s=>s==="contact" && kind==="belt"?"wide":s)??["wide","driver","driven","wide"],actors};
}
function axisInput(input:unknown,contactRequired:boolean,details:AxisDetails){
  const plan:Record<string,unknown>={...input as object};
  for(const role of ["arm","support","rider","surface","casing","inlet","rotor","outlet","driver","driven"]){
    if(!Object.hasOwn(plan,role))continue;
    const piece=normalizePiece(plan[role]) as Record<string,unknown>;
    if(piece?.id===role)delete piece.id;
    plan[role]=piece;
  }
  if(Object.hasOwn(plan,"driver") && details.drive)return driveAxis(plan,details.drive,details);
  if(Object.hasOwn(plan,"casing"))return dischargeAxis(plan,details);
  if(Object.hasOwn(plan,"arm")){
    const rider=plan.rider as {x?:unknown}|undefined;
    const angles=(plan.arm as {angles?:unknown}|undefined)?.angles;
    if(Array.isArray(rider?.x) && rider.x.length===2 && Array.isArray(angles) &&
        angles.length===4 && angles[1]===angles[2] && angles[0]!==angles[1] && angles[0]===angles[3]){
      const [from,to]=rider.x;
      rider.x=[from,from,to,to];
    }
    if(Array.isArray(plan.surroundings) && plan.surroundings.length<=4)plan.surroundings=plan.surroundings.map(normalizePiece);
    return mountedAxis(plan,contactRequired);
  }
  if(Array.isArray(plan.actors) && plan.actors.length<=6)plan.actors=plan.actors.map(normalizePiece);
  return plan;
}
type AxisDetails={
  finish?:Studio["finish"];
  contact?:{x:number;y:number};
  volute:boolean;
  trail?:string;
  index?:Indexing;
  rules?:Relation[];
  sight?:Sight;
  profile?:{axis:number;width:number};
  linear?:boolean;
  repeated:Map<string,number>;markers:Map<string,number>;discharge:boolean;drive?:Coupling;belt?:string;
  resizing:Map<string,z.infer<typeof axisPart>>;
};
function compileAxis(input:unknown,details:AxisDetails,contactRequired:boolean){
  const {repeated,markers}=details;
  const {actors,steps,title,paper,shots}=axisScene.parse(axisInput(input,contactRequired,details));
  if(!actors.some(a=>a.turn && new Set(a.turn.angles).size>1))throw Error("Missing rotation");
  const wheels=actors.filter(a=>a.turn?.repeat);
  for(const a of actors){
    const {mount}=a;
    const {box:b}=a;
    if(mount){
      const target=actors.find(t=>t.id===mount.axis);
      if(!target?.turn || a.turn || a.centers || a.stops)throw Error("Invalid mount");
      // A solid, centred inlet painted on top of a rotor can blank
      // the blade tips. Preserve thin rings and full rear housings.
      if(target.turn.repeat && actors.indexOf(a)>actors.indexOf(target) && a.parts.every(p=>p.circle) &&
          mount.at[0]===50 && mount.at[1]===50 && a.parts.some(p=>!p.stroke && p.circle![2]>=35)){
        const scale=Math.min(1,.32*Math.min(target.box[2],target.box[3])/Math.max(b[2],b[3]));
        b[2]=Math.max(2,b[2]*scale);b[3]=Math.max(2,b[3]*scale);
      }
      const [x,y]=pin(target.box,target.turn.pivot);
      b[0]=x-b[2]*mount.at[0]/100;
      b[1]=y-b[3]*mount.at[1]/100;
    }
  }
  const layers=actors.map(({mount,stops,...a},index)=>{
    const {box:b}=a;
    if(stops){
      if(a.centers || a.turn || stops.length!==steps.length)throw Error("Invalid stops");
      // Resolve after all mounts. A destination on a blade follows its
      // actual pose at the end of the narrated cue, not the rest pose.
      a.centers=stops.map(({actor,at},i)=>{
        const target=actors.find(t=>t.id===actor);
        if(!target || target.stops || target.centers)throw Error("Invalid stops");
        const [x,y]=pin(target.box,at);
        if(!target.turn)return [x,y];
        const [u,v]=pin(target.box,target.turn.pivot);
        const theta=target.turn.angles[i]*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
        return [u+(x-u)*c-(y-v)*s,v+(x-u)*s+(y-v)*c];
      });
    }
    // A travelling circular tracer conveys position only. Preserve the
    // authored route and aspect ratio but leave the blade tips visible.
    if(wheels.length===1 && a.centers && a.parts.every(p=>p.circle)){
      const [, ,w,h]=wheels[0].box;
      const scale=Math.min(1,Math.max(5,Math.min(w,h)*.15)/Math.max(b[2],b[3]));
      b[2]=Math.max(2,b[2]*scale);b[3]=Math.max(2,b[3]*scale);
    }
    if(a.centers && /^(tracer|marker|drop|droplet|particle)$/i.test(a.id) && b[2]===b[3] &&
        a.parts.every(p=>p.circle && p.circle[0]===50 && p.circle[1]===50)){
      const radius=Math.max(...a.parts.filter(p=>!p.stroke).map(p=>p.circle![2]));
      if(radius>=10)markers.set(a.id,radius);
    }
    // A concentric disc is invariant under a turn. Preserve it once,
    // then repeat the blade outline instead of repainting the same disc.
    const repeatIndex=a.turn?.repeat?a.parts.findIndex(p=>!p.circle ||
      p.circle[0]!==a.turn!.pivot[0] || p.circle[1]!==a.turn!.pivot[1]):-1;
    if(a.turn?.repeat && repeatIndex<0)throw Error("No blade");
    // A later filled backing disc hides every repeated blade. Move only
    // concentric, full-size backing paint underneath the moving detail.
    if(a.turn?.repeat){
      const blade=a.parts[repeatIndex];
      const backing=a.parts.filter(p=>p.circle && !p.stroke && p.circle[0]===a.turn!.pivot[0] &&
        p.circle[1]===a.turn!.pivot[1] && p.circle[2]>=40);
      if(backing.some(p=>a.parts.indexOf(p)>repeatIndex))
        a.parts=[...backing,...a.parts.filter(p=>!backing.includes(p))];
      if(backing.length)blade.color=legibleInk(blade.color,backing.at(-1)!.color);
      if(details.discharge && a.id==="rotor"){
        // A stroke on a closed vane turns a solid blade into a hairline.
        // Keep open profiles open and give them enough weight to survive
        // the establishing shot. Judge the ink against the local well.
        const well=backing.at(-1)??actors.find(b=>b.id==="casing")?.parts.filter(p=>!p.stroke).at(-1);
        if(well)blade.color=silhouetteInk(blade.color,well.color);
        if(blade.path && /z\s*$/i.test(blade.path))delete blade.stroke;
        else if(blade.path && blade.stroke)blade.stroke=Math.max(4,blade.stroke);
      }
      repeated.set(a.id,a.parts.indexOf(blade));
    }
    const parts=outlineLayers(a,index);
    return {...a,parts};
  });
  // Paint small travelling markers above the casing, even when the
  // director listed the tracer before its destination.
  const tracer=(a:typeof layers[number])=>!!a.centers && !!actors.find(t=>t.id===a.id)?.parts.every(p=>p.circle);
  const priority=(a:typeof layers[number])=>tracer(a)?2:/^(outlet|nozzle|exit)$/i.test(a.id)?1:0;
  layers.sort((a,b)=>priority(a)-priority(b));
  return {title,steps,rig:{paper,shots,actors:layers}};
}

// Return only a bounded category. No provider strings enter telemetry.
export function mechanismIssue(error:unknown){
  if(error instanceof AssemblyError)return "motion";
  if(error instanceof RotaryError)return error.issue;
  if(error instanceof ContactError)return "contact";
  if(error instanceof StoryError){
    if(/unique|identifier|part id|focus must/i.test(error.message))return "identity";
    if(/profile|view|section|exterior|shot|under the shell/i.test(error.message))return "composition";
    if(/geometry|motion|deform|reshape|opening/i.test(error.message))return "motion";
    if(/reading|caption/i.test(error.message))return "payload";
    if(/24 KiB/i.test(error.message))return "size";
    return "illustration";
  }
  if(error instanceof RelationError)return "contact";
  if(error instanceof z.ZodError){
    const path=error.issues[0]?.path;
    if(path?.[0]==="actors"){
      if(path.includes("part"))return "motion";
      if(path.includes("icon") || path.includes("path"))return "path";
      return path.includes("layers")?"illustration":"actorfields";
    }
    if(path?.[0]==="beats")return "beatfields";
    if(path?.[0]==="shots")return "beatfields";
    if(path?.[0]==="parts" && !path.includes("path"))return "actorfields";
    const shape=error.issues[0]?.path.find(key=>key==="rect" || key==="circle" || key==="path");
    return shape==="rect"?"rectschema":shape??"schema";
  }
  const message=error instanceof Error?error.message:"";
  if(message==="Invalid transfer endpoint")return "identity";
  if(message==="Signal placement")return "placement";
  if(message==="Signal preflight")return "preflight";
  if(message==="Signal size")return "size";
  if(message==="Open fill")return "outline";
  if(message==="Use a pickup contour")return "illustration";
  if(["Missing state","State mismatch","Inconsistent payload","Ambiguous transfer payload"].includes(message))return "payload";
  if(["Wrong origin","Missing destination","Missing intermediate","Unexpected detour","Premature transfer","Open feedback",
    "Incomplete fan-out","Invalid dependency","Missing independent inputs","Unavailable link","Disconnected signal"].includes(message))return "causality";
  if(message==="Circle outside box")return "circle";
  if(message==="Empty rectangle")return "rectempty";
  if(message==="Rectangle outside box")return "rectbounds";
  if(message==="Radius requires rectangle")return "rectschema";
  if(message==="Choose one outline" || message==="Invalid hatch")return "outline";
  if(/local contour|path command|local coordinates|morph commands/i.test(message))return "path";
  if(/contour|outline|rectangle|circle|coordinates|path command/i.test(message))return "contour";
  if(/identity|distinct ids|unknown actor/i.test(message))return "identity";
  if(/arrival|trajectory|flow geometry|discharge cue|stops/i.test(message))return "trajectory";
  if(/joint|support|contact|mount|spring|surface|connected|attachment/i.test(message))return "contact";
  if(/rotation|rotor|motion|changing|progress|angle|turn|drive/i.test(message))return "motion";
  if(/label|simplify|composition/i.test(message))return "composition";
  return "validation";
}

export function mechanismFeedback(error:unknown){
  if(error instanceof AssemblyError)return error.message+" Keep unrelated artwork unchanged.";
  if(error instanceof RotaryError)return error.message+" Preserve every valid layer. Resubmit the complete plan.";
  if(error instanceof ContactError)return error.message+" Keep the rest of the illustration unchanged.";
  if(error instanceof StoryError)return error.message;
  if(error instanceof RelationError)return error.feedback+" Keep unrelated artwork unchanged.";
  if(error instanceof z.ZodError){
    const details=error.issues.slice(0,3).map(issue=>{
      const limit=issue.code==="too_big"?" maximum "+String(issue.maximum):
        issue.code==="too_small"?" minimum "+String(issue.minimum):"";
      return (issue.path.join(".")||"scene")+" ("+issue.code+limit+")";
    });
    const path=error.issues[0]?.path;
    const example=path?.includes("rect")?" Use rect [x,y,width,height] in local units, e.g. [5,10,90,80].":
      path?.includes("icon")?" Use a compact M L Q C Z silhouette or an exact construction name.":
      path?.includes("poses")?" Use 1 to 5 [dx,dy,degrees] poses with dx and dy between -50 and 50.":"";
    return "Correct "+details.join(", ")+"."+example+" Follow the tool schema and keep the other valid layers.";
  }
  const reason=error instanceof Error?error.message:"";
  const hints:Record<string,string>={
    "Disconnected signal":"Connect every actor to the same system through a beat. Remove unused actors.",
    "Invalid transfer endpoint":"Use two distinct existing actor IDs in each transfer.",
    "Missing state":"Use a short meaningful state name.",
    "State mismatch":"Keep a forwarded state and physical quantity unchanged. For a transformation use a distinct output state ID.",
    "Invalid dependency":"Show the incoming transfers to the sender before its output. Omit explicit dependency indices.",
    "Missing independent inputs":"Send two distinct sources to one combining actor, then deliver its output.",
    "Signal size":"Shorten paths. Keep one detail layer on each actor and at most one moving part. Keep the causal route.",
    "Open fill":"Close every subpath of the filled detail with Z or omit solid for linework.",
    "Use a pickup contour":"Draw the pickup under the guitar strings with an original coil and pole pieces. Do not substitute a microphone.",
    "Signal placement":"Separate actor positions and give the signal room to travel around labels.",
    "Signal preflight":"Simplify overlong paths and labels. Keep icon details inside the silhouette.",
    "Wrong origin":"Start the first beat at the specified source ID.",
    "Missing destination":"Use the exact requested destination as the last receiver label or ID.",
    "Premature transfer":"A sender acts before receiving its input. Show its incoming handoff first.",
    "Unexpected detour":"Use one chain with no repeated actor. Each from must equal the previous to.",
    "Missing intermediate":"Show the intermediate transformation before the final delivery.",
    "Incomplete fan-out":"Show a published event going to the broker and one Event copy going from the broker to each named subscriber. Label each Subscriber A, Subscriber B, etc. Bindings are not payloads.",
    "Inconsistent payload":"Check the source output and receiver input. Voltage and charge are different quantities. A microphone feeds electrical audio to its preamp.",
    "Open feedback":"Close the feedback cycle with directed transfers. Show the physical input to the sensor and the measured return to the controller.",
    "Unavailable link":"Use the required endpoint IDs. Remove any direct transfer across the failed link in either direction. Include every working intermediate hop.",
    "Ambiguous transfer payload":"Use just a short noun phrase for the payload. Put endpoints in from and to.",
    "Signal composition":"Simplify to four actors and four transfers with short icons and labels.",
    "Ambiguous signal identity":"Give each actor a unique id and unique label. Use ids for from and to.",
    "Missing opposed contact":"Use two actors docked on opposite sides of one solid target. Match gaps to each step, start open, touch together at zero and reopen for release.",
    "Missing contact face":"Include a solid filled face on each docked actor. Keep linework as separate parts.",
    "Cyclic attachment":"Choose a root actor with no parent. Never follow or dock back to a child.",
    "Invalid contact gaps":"Give dock.gaps one nonnegative number per step. Zero means touching.",
    "Invalid spring stop":stopGuide,
    "Invalid sight line":sightGuide,
    "Invalid outlet contact":outletGuide,
    "Invalid drive load":"Specify a fixed load for a press or paired drive. Omit load for a return spring.",
    "Invalid attachment":"Use only one motion per actor. Give a docked actor box, parts and dock. No to, poses, centers, turn or morph. Use a rigid parent id.",
    "Insufficient slide travel":"Use four different stages of lift with progress fractions, e.g. [0,0.35,1,0].",
    "Invalid return spring":"Use a spring:true joint from a fixed seat to the moving flange. Move the flange towards the seat then back with poses [0,1,1,0]. Leave space between the pins. Do not cross them.",
    "Invalid drive motion":"Use four distinct driver angles starting at zero with absolute values no larger than 180 degrees.",
    "Missing rotation":"Give the rotating actor a turn with distinct angles.",
    "No blade":"Include a radial path for the blade. A centered disc has no visible rotation.",
    "Choose one outline":"Use exactly one path, rect, hatch or circle per part.",
    "Invalid hatch":"Use hatch [10,10,80,80,6,20] with no morph, or author one path.",
    "Empty rectangle":"Use positive width and height. Draw a line with a stroked path instead of a zero-width rect.",
    "Radius requires rectangle":"Only rect can use radius. Put the circle radius in circle [cx,cy,r].",
    "Rectangle outside box":"Use local rect [x,y,width,height] with x+width and y+height at most 100. A full layer is [0,0,100,100].",
    "Invalid mount":"Place mount only on a stationary actor and use the rotating actor id for its axis.",
    "Circle outside box":"Use local circle [50,50,r] with radius at most 50.",
    "Invalid center path":"Give the translating actor one world center per step and no turn.",
    "Use one progress value per step":"Use centers alone for rigid translation. Give exactly one world center per cue. Omit to, poses and morph.",
    "Show a changing mechanism":"Change the world centers of a moving actor across cues. Camera movement alone is insufficient.",
    "Collapsed spring":"Separate both spring endpoints by a visible gap throughout travel.",
    "Unknown or self joint":"Use distinct existing actor ids for both ends of each joint.",
    "Conflicting identity":"Use one short label per role. Refer to [arm], [surface], [rider] or [support] in the steps and keep the requested subject.",
    "Invalid flow geometry":"Use a solid stationary casing and outlet. Give tracer a square box and one filled circle [50,50,45].",
    "Broken trajectory":"Overlap the filled outlet with the filled casing. Keep intermediate tracer stops inside the chamber, then near the shared mouth, then inside the outlet.",
    "Invalid crossing":"Give one rider.x number per step, including unchanged positions.",
    "Missing surface pair":"Use surface with y and color, and rider with width, height, x and parts.",
    "No horizontal support":"Use surface.y and surface.color, a solid rider and distinct horizontal positions in rider.x.",
    "Ambiguous arrival":"Use one small moving tracer and a separate, filled, stationary actor named outlet. End the tracer at the outlet.",
    "Multiple arrivals":"Give rim and outlet separate captions and stops. Use just one arrival per step.",
    "Missing arrival":"Show the final arrival at the requested outlet in its own step with its own marker stop.",
    "Wrong discharge cue":"Show the inlet in step one, acceleration in step two, the rotor rim in step three and the outlet in step four.",
    "Invalid stops":"Use stops OR centers. Give one stop per step on a fixed or rotating actor. Use its exact id.",
    "Use a rigid, independent rotor and one angle per cue":"Use one angle per step. Omit centers, poses, joints and to on rotating actors.",
    "Use distinct ids and fewer parts":"Use distinct actor ids, reserve wide for the camera and keep under 28 parts total.",
    "Use 0..100 local coordinates":"Keep every local control point within 0..100.",
    "Invalid local contour":"Use short absolute M L Q C Z paths. A Q uses four numbers and a C uses six.",
    "Missing path command":"Start an outline with M and give a new command after Z. Use only M L Q C Z.",
    "Empty contour":"Use a filled rectangle or a path with at least three points.",
    "Missing contact":"Include contact with fixed and moving actor ids and one closed flag per step."
  };
  const hint=Object.hasOwn(hints,reason)?hints[reason]:"Keep all required actors and their relationships. Shorten labels, simplify long contours and keep every local point within 0..100.";
  return error instanceof ArtworkError?
    "Fix part "+(error.partIndex+1)+" of compiled actor "+(error.actorIndex+1)+". "+hint+" Preserve the other artwork.":hint;
}
const guide="Draw ONE physical or conceptual space. Use rig.actors in paint order. Use 3-5 named actors and 8-14 parts total. Place them freely in a 480x240 world with box=[left,top,width,height]. Compose in depth, use vertical space, cutaways, nested parts and negative space. Avoid a row of icons or cards. Each part is an ORIGINAL local path inside its own actor: absolute M L C Q Z, coordinates 0..100, hex color, stroke 0 for fill or 1-4 for a line. Layer materials, silhouettes, shadows, small details. Use distinct short ASCII ids. Give key actors short labels. Animate at least one actor with to=[left,top,width,height] or a part morph (matching commands). Keep stationary references fixed. Optional joints are rods or cables connecting from and to actor ids at local points a and b in 0..100. Use shots, one id per cue, wide then successive moving details then wide. No code.";
export const rigGuide=guide+" For each moving actor set signal to one exact changing key. Its sampled MINIMUM maps to box and original paths, MAXIMUM to to and morph. When a quantity decreases it starts at to. Never invent readings. Use film.rig, without chain or drawing.";
export const hanging=(text:string)=>/\b(?:overhead cable|suspended|hoist|winch)\b/i.test(text) &&
  /\b(?:lift|raises?|rise[sn]?|lower\w*|height|pallet|load)\b/i.test(text);
export const switching=(text:string)=>/\b(?:relay|contacts?)\b/i.test(text) && /\b(?:circuit|switch|closes?|opens?)\b/i.test(text);
export const cableGuide="Include film.suspension. Draw a stationary support near the top and a single load near the floor in one 480 by 240 space. Each has box [left,top,width,height] and 3-5 layered parts. A part uses hex color and path with local 0..100 coordinates, uppercase M L H V Q C Z. Omit stroke for filled shapes. Include recognizable structural details and shading. Let the support meet its bottom center and the load meet its top center. Use optional scenery behind the moving assembly. Set signal to the exact HEIGHT key. The compiler adds the cable, travel, camera and labels. Do not draw a separate hook or cable.";
const plate=actor.omit({id:true,to:true}).extend({parts:z.array(part.omit({morph:true})).min(1).max(7)});
const hangingScene=z.strictObject({
  support:plate,load:plate,signal:z.string().regex(/^[a-zA-Z]\w{0,19}$/),
  scenery:z.array(plate).max(2).optional(),paper:color.optional()
});
// The author supplies the art and the world. Only one physical quantity
// drives the whole suspended assembly. Derive the other pose and keep all
// hardware rigid in load coordinates, including during downward travel.
export function suspensionRig(input:unknown,keys:string[]){
  const {suspension}=z.strictObject({suspension:hangingScene}).parse(input);
  const {support,load,signal,scenery=[],paper}=suspension;
  if(!keys.includes(signal))throw Error("Unknown height key");
  const [x,y,w,h]=load.box;
  const stop=support.box[1]+support.box[3]+Math.max(14,h*.3);
  if(y-stop<5)throw Error("Insufficient travel");
  return {actors:[...scenery.map((s,i)=>({...s,id:"back"+i})),{...support,id:"support"},
    {...load,id:"load",signal,to:[x,stop,w,h]}],suspension:{support:"support",load:"load"},paper};
}
export const switchGuide=" Include rig.contact with fixed and moving actor ids, a and b the local [x,y] contact tips on the respective painted surfaces, and closed booleans matching each step. Use one rigid moving armature including its contact plate, box in open position. The compiler slides it to join a and b when closed. Use a spring:true joint between a stationary support and the armature for the return spring. Never draw a separate floating spring.";
export function spatialParameters(suspended=false){
  const {$schema:_,...parameters}=z.toJSONSchema(suspended?z.strictObject({suspension:hangingScene}):
    z.strictObject({rig:measuredRig}),{target:"draft-7"});
  return parameters;
}
export function usesTranslationTool(prompt:string){
  return translationOnly(prompt) && !linearMode(prompt) && !interruptedPath(prompt) &&
    !passageQuestion(prompt) && !inclinedQuestion(prompt) && !switching(prompt) && !hingedQuestion(prompt) &&
    !driveKind(prompt) && !dischargeQuestion(prompt) && !rotatingQuestion(prompt) &&
    !springReturn(prompt) && !springStop(prompt) && !slidingOutlet(prompt);
}
export function spatialTool(prompt:string){
  if(storyQuestion(prompt) && rotaryIntent(prompt))return rotaryTool();
  if(storyQuestion(prompt))return storyboardTool(prompt);
  if(signalQuestion(prompt))return signalTool(prompt);
  const mode=linearMode(prompt);
  const moving=slidingStory.shape.rig.shape.actors;
  const sustained=sustainedContact(prompt) && !!grade(prompt);
  const ordered=travelOrder(prompt) && /\b(?:intersection|crossing)\b/i.test(prompt);
  const schema=usesTranslationTool(prompt)?indexedRequest(prompt)?
    slidingStory.extend({rig:slidingStory.shape.rig.pick({paper:true}).extend({
      indexing:/\bspring\b/i.test(prompt)?indexing.required({mount:true}):indexing,
      actors:z.array(moving.element.omit({centers:true,follow:true})).min(2).max(3)
    })}):ordered || sustained?slidingStory.extend({rig:slidingStory.shape.rig.pick({paper:true,shots:true,trail:true}).extend({
      actors:z.array(moving.element.omit({follow:true})).min(ordered?3:2).max(ordered?4:2),
      constraints:ordered?z.array(z.strictObject({kind:z.literal("align"),actor:id,target:id,axis:z.enum(["x","y"])})).length(2):
        z.array(z.strictObject({kind:z.literal("surface"),actor:id,target:id,side:z.literal("top"),
          gaps:z.array(z.literal(0)).length(4)})).length(1)
    })}):slidingStory:mode?story.omit({rig:true}).extend({steps:story.shape.steps.length(4),drive:linearSchema(mode,oneOutline)}):
    interruptedPath(prompt)?sightScene:passageQuestion(prompt)?passageScene:inclinedQuestion(prompt)?inclinedScene:
    switching(prompt)?illustratedStory.extend({rig:illustratedRig.required({contact:true})}):
    hingedQuestion(prompt)?(needsSurface(prompt)?crossingTool:hingeScene):driveKind(prompt)?driveScene:
    dischargeQuestion(prompt)?(hasVolute(prompt)?collectorScene:discharge):rotatingQuestion(prompt)?axisScene:springReturn(prompt)?returnStory:
    springStop(prompt)?valveScene:slidingOutlet(prompt)?outletScene:freeTool;
  const {$schema:_,...parameters}=z.toJSONSchema(schema,{target:"draft-7"});
  return {type:"function",function:{name:"direct_mechanism",parameters,
    description:"Explain a working mechanism through a single illustrated, narrated sequence."}};
}
export const spatialGuide='Design one original working illustration. Give a title, four short causal steps and rig.actors in paint order. Choose 3-6 actors. Each needs id, box [left,top,width,height] in a 480x240 world and parts. Each part needs hex color and exactly one local 0..100 shape: rect [x,y,width,height], circle [cx,cy,r], hatch or path M L Q C Z. Limit to 14 parts total. Use distinctive silhouettes, section detail, contrasting materials, depth and negative space. Give important bodies short labels. Choose a composition and camera rig.shots that reveal how it works, one actor id or wide per step. Only animate changing actors. Choose ONE motion: to box with poses [0,1,1,0] for a return, centers for a free path, turn with pivot and angles, follow for a rigid child (parent id), or dock for contact. Example dock: {"target":"piece","side":"left","gaps":[40,0,0,40]}. Dock aligns solid faces automatically and only takes width and height from box. Omit all other motion fields on docked actors. Describe what is visible at each step in the user’s language. No code or numeric estimates.';
export const rotatingQuestion=(s:string)=>/\b(?:hinged?|pivoting arm|swing gate|rotor|impeller|flywheel|turbine|turnstile|windmill|propeller|lever|flap|boom gate|drawbridge|camshaft|ratchet)\b/i.test(s);
export function storyQuestion(q:string){
  if(!/\b(how|why|explain|show|illustrate|animate|demonstrate|what happens|visualize)\b/i.test(q) ||
    /\d|\b(?:briefly|one sentence|no visuals?|no animation|text only|code|algorithm|mermaid|compare|diagram only|table|calculate|simulate|plot|chart|network|packets?|routers?|feedback loop|software|program|function|database|protocol|api|system design|server|transactions?|history)\b/i.test(q))return false;
  // Contact, linkage and flow questions retain their stronger physical checks.
  if(rotaryIntent(q) || sliderQuestion(q) || railContact(q))return true;
  if(compressionQuestion(q) && !linearMode(q) && !driveKind(q))return true;
  if(switching(q) || interruptedPath(q) || inclinedQuestion(q) || driveKind(q) || linearMode(q) ||
    passageQuestion(q) || hingedQuestion(q) || dischargeQuestion(q) || springReturn(q) ||
    /\b(?:shaft rotation|detent|stylus|spring.loaded|belt drive|solenoid|gripper|pulley|contacts?)\b/i.test(q))return false;
  if(axialQuestion(q) || /\b(?:cross[ -]section|cutaway|exploded view|profile view|side view|end view|close[ -]?up|inner workings|internal structure|changing viewpoints?)\b/i.test(q))return true;
  if(signalQuestion(q) || rotatingQuestion(q))return false;
  if(/\b(?:bimetal\w* strips?|capacitive pressure sensors?|(?:slide|sliding|linear|slider) potentiometers?)\b/i.test(q))return true;
  return /\b(?:deform\w*|vibrat\w*|refract\w*|compress\w*|flex\w*|expand\w*|bend\w*|magnif\w*|resona\w*|polariz\w*|absorb\w*|focus(?:es|ing)?|transform\w*|converts?|stores?)\b/i.test(q) ||
    /\b(?:lens|capacitor|inductor|speaker|loudspeaker|bearing|transducer|fiber|fibre|diaphragm|microphone|diode|transformer|transistor|motor|oscillator|turbine|battery|semiconductor|fuse|buzzer|crystal|capacitive|touchscreen|earbud|electromagnet|nozzle)\b/i.test(q);
}
export function spatialQuestion(text:string){
  if(storyQuestion(text))return true;
  return signalQuestion(text) || /\b(?:how|explain|show|illustrate|animate|demonstrate)\b/i.test(text) &&
    (interruptedPath(text) || inclinedQuestion(text) || !!driveKind(text) || rotatingQuestion(text) || /\b(?:mechanism|mechanical|pulley|piston|linkage|actuator|elevator|lift|hydraulic|brake|valve|clutch|relay|switch|solenoid|pump|engine|compressor|gearbox|gripper|crane|conveyor|press|suspension|cutaway|cross.section)\b/i.test(text));
}

type Box=z.infer<typeof box>;
type Rig=z.infer<typeof rig>;
// Names survive insertion and reordering of sibling layers. Retain the
// original positional ids when loading proposals without a feature key.
function markId(actor:string,part:{feature?:string},index:number){
  return "art-"+actor+(part.feature?"_f-"+part.feature:"_p"+index);
}
function prepare(a:Rig["actors"][number],n:number,run?:ModelRun,index=0){
  const keys=a.parts.map((p,i)=>markId(a.id,p,i));
  if(new Set(keys).size!==keys.length)
    throw new RelationError("Give each named feature on "+a.id+" its own distinct key.");
  const parts=a.parts.map((p,j)=>{
    const repair=!run && !p.morph;
    try{
      const start=parsePath(p.path,repair),end=p.morph?parsePath(p.morph):start;
      if(start.length!==end.length || start.some((c,i)=>end[i].verb!==c.verb))throw Error("Mismatched morph commands");
      return {...p,start,end};
    }catch(error){throw new ArtworkError(error,index,j);}
  });
  const active=a.to || a.parts.some(p=>p.morph);
  let poses=Array<number>(n).fill(0);
  if(active && run){
    const s=run.signals.find(s=>s.key===a.signal);
    if(!s)throw Error("Bind moving actors to a signal");
    const values=run.frames.map((_,i)=>s.values[i*run.stride]);
    const lo=Math.min(...values),span=Math.max(...values)-lo;
    if(!span)throw Error("Stationary driver");
    poses=values.map(v=>(v-lo)/span);
  }else if(active){
    if(!a.poses || a.poses.length!==n)throw Error("Use one progress value per step");
    poses=a.poses;
  }
  const boxes=poses.map(t=>a.box.map((v,j)=>v+((a.to??a.box)[j]-v)*t) as Box);
  if(a.centers){
    if(a.centers.length!==n || a.turn || a.poses || active)throw Error("Invalid center path");
    a.centers.forEach(([x,y],i)=>{
      const [, ,w,h]=a.box;
      boxes[i]=[x-w/2,y-h/2,w,h];
    });
  }
  return {...a,parts,poses,boxes};
}

type Prepared=ReturnType<typeof prepare>;
// Only the border of an unfilled rectangular housing is occupied.
function emptyFrame(a:Prepared){
  if(a.turn || a.parts.length!==1)return false;
  const [p]=a.parts;
  return p.stroke && !p.morph && p.start.map(s=>s.verb).join("")==="MLLLZ" &&
    p.start.flatMap(s=>s.values).join()==="0,0,100,0,100,100,0,100";
}
function checkReturnSpring(links:z.infer<typeof joint>[],lookup:Map<string,Prepared>){
  const link=links[0];
  const fail=()=>{throw Error("Invalid return spring");};
  if(links.length!==1 || !link.spring)return fail();
  const hosts=[lookup.get(link.from)!,lookup.get(link.to)!];
  if(hosts.some((host,i)=>host.dock && host.dock.target!==hosts[1-i].id))return fail();
  if(hosts.filter(a=>a.to || a.dock).length!==1 || hosts.some(a=>a.centers || a.turn || a.follow || a.parts.some(p=>p.morph) ||
    !a.parts.some(p=>!p.stroke) || a.to && (a.box[2]!==a.to[2] || a.box[3]!==a.to[3])))return fail();
  const offsets=hosts[0].boxes.map((box,i)=>{
    const [x,y]=pin(box,link.a),[u,v]=pin(hosts[1].boxes[i],link.b);
    return [u-x,v-y];
  });
  const [x,y]=offsets[0],rest=Math.hypot(x,y);
  const [u,v]=offsets.at(-1)!;
  // Projection onto the initial axis is linear between cues. Preserve
  // a gap throughout travel, require compression and return to rest.
  if(rest<5 || Math.hypot(x-u,y-v)>.1 ||
    offsets.some(([a,b])=>a*x+b*y<4*rest || Math.hypot(a,b)>rest+.1) ||
    !offsets.some(([a,b])=>Math.hypot(a,b)<rest-1))return fail();
}
function pin(box:Box,[x,y]:number[]){
  return [box[0]+x*box[2]/100,box[1]+y*box[3]/100] as const;
}

// Intersect the suspension axis with the authored paint, including paths
// inset from their actor rectangle. The anchor stays in local coordinates
// as the assembly moves and the camera changes. Filled paths close implicitly.
function cablePort(actor:Prepared,lower:boolean):[number,number]{
  const hits:number[]=[];
  if(actor.parts.some(p=>p.morph))throw Error("Suspension needs rigid contact surfaces");
  walkPaint(actor,(x,y,u,v)=>{
    if(x===50 && u===50)hits.push(y,v);
    else if((x-50)*(u-50)<=0 && u!==x)hits.push(y+(v-y)*(50-x)/(u-x));
  });
  if(!hits.length)throw Error("Suspension axis misses the artwork");
  return [50,lower?Math.max(...hits):Math.min(...hits)];
}

// Resolve attachments in world space before fitting the complete sweep.
// A moving part inherits a single rigid translation. Marks, contact points
// and links then interpolate with exactly the same cue clock.
function constrain(plan:Rig,lookup:Map<string,Prepared>){
  const {suspension,contact}=plan;
  if(suspension && contact)throw Error("Ambiguous assembly");
  if(suspension){
    const support=lookup.get(suspension.support),load=lookup.get(suspension.load);
    if(!support || !load || support===load || support.to || support.centers || !load.to)throw Error("Invalid suspension");
    const [cx,bottom]=pin(support.box,[50,100]);
    const [,y,w,h]=load.box;
    const gap=Math.max(14,h*.3);
    // Never allow a suspended object to pass through its support.
    const limit=bottom+gap;
    const start=Math.max(y,limit),end=Math.max(load.to[1],limit);
    if(Math.abs(start-end)<5)throw Error("No usable vertical travel");
    load.boxes=load.poses.map(t=>[cx-w/2,start+(end-start)*t,w,h]);
    const other=(plan.joints??[]).filter(j=>![j.from,j.to].includes(load.id)).slice(0,6);
    plan.joints=[{from:support.id,to:load.id,a:cablePort(support,true),b:cablePort(load,false),color:"#dce9f5"},...other];
  }
  if(contact){
    const fixed=lookup.get(contact.fixed),moving=lookup.get(contact.moving);
    if(!fixed || !moving || fixed===moving || fixed.to || fixed.centers || moving.centers || contact.closed.length!==moving.boxes.length ||
      !contact.closed.includes(true) || !contact.closed.includes(false))throw Error("Invalid switching sequence");
    const [x,y,w,h]=moving.box;
    const [u,v]=pin(fixed.box,contact.a),[a,b]=pin(moving.box,contact.b);
    if(Math.hypot(u-a,v-b)<6)throw Error("Missing open gap");
    moving.boxes=contact.closed.map(closed=>closed?[x+u-a,y+v-b,w,h]:[x,y,w,h]);
  }
}
// A gate sweeping through a quarter turn needs much less room than a
// wheel. Each rotated corner reaches its extrema at the endpoints or a
// cardinal direction. The rotating box contains the path control hull.
function sweptArea(a:Prepared,x:number,y:number,r:number){
  const {angles,repeat}=a.turn!;
  if(repeat || Math.max(...angles)-Math.min(...angles)>=360)
    return {left:x-r,right:x+r,top:y-r,bottom:y+r};
  const [u,v,w,h]=a.boxes[0];
  const pad=Math.max(...a.parts.map(p=>(p.stroke??0)/2))+.1;
  const xs=[x-4,x+4],ys=[y-4,y+4];
  const quarter=Math.PI/2;
  for(const px of [u,u+w])for(const py of [v,v+h]){
    const start=Math.atan2(py-y,px-x),distance=Math.hypot(px-x,py-y);
    const lo=start+Math.min(...angles)*Math.PI/180,hi=start+Math.max(...angles)*Math.PI/180;
    const consider=(t:number)=>{
      xs.push(x+distance*Math.cos(t));ys.push(y+distance*Math.sin(t));
    };
    consider(lo);consider(hi);
    for(let i=Math.ceil(lo/quarter);i*quarter<hi;i++)consider(i*quarter);
  }
  return {left:Math.min(...xs)-pad,right:Math.max(...xs)+pad,top:Math.min(...ys)-pad,bottom:Math.max(...ys)+pad};
}
const overlaps=([x,y,w,h]:Box,[u,v,p,q]:Box)=>x<u+p && u<x+w && y<v+q && v<y+h;

// Keep the annotation outside the rotating strip. Project the upright
// text box onto its normal, then reserve the full sampled trajectory.
function followArm(view:Studio,a:Prepared,hinge:Hinge,width:number,actors:Prepared[],placed:Box[]){
  const [x,y,w,h]=a.boxes[0],[cx,cy]=hinge.pivot;
  if(w<2*h || a.turn?.repeat || Math.max(...hinge.angles)-Math.min(...hinge.angles)>160)return false;
  const reach=cx-x<w/2?x+w-cx:x-cx;
  const pad=Math.max(...a.parts.map(p=>p.stroke??0))/2+4;
  // If a traveller blocks both flanks, place the caption beyond the
  // free end. The camera can include a short excursion beyond the frame.
  for(const fraction of [.68,.5,.84,1,.35,.94])for(const side of [-1,1]){
    const samples=hinge.angles.map((end,i)=>Array.from({length:13},(_,k)=>{
      const start=hinge.angles[Math.max(0,i-1)],t=k/12;
      const angle=(start+(end-start)*t)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
      if(fraction===1){
        const extra=width/2*Math.abs(c)+8*Math.abs(s)+pad;
        const along=reach+Math.sign(reach)*extra;
        const normal=side===-1?0:-Math.max(12,h);
        return [cx+along*c-normal*s,cy+along*s+normal*c];
      }
      const gap=side*(Math.abs(s)*width/2+Math.abs(c)*8+pad)+(side>0?y+h-cy:y-cy);
      return [cx+reach*fraction*c-gap*s,cy+reach*fraction*s+gap*c];
    }));
    const xs=samples.flat().map(p=>p[0]),ys=samples.flat().map(p=>p[1]);
    const left=Math.min(...xs)-width/2,right=Math.max(...xs)+width/2,top=Math.min(...ys)-8,bottom=Math.max(...ys)+8;
    const sweep:Box=[left,top,right-left,bottom-top];
    if(left< -40 || right>520 || top< -40 || bottom>280 ||
      placed.some(b=>overlaps(b,sweep)) || actors.some(b=>b!==a && !b.turn && b.boxes.some((box,i)=>{
        const prev=b.boxes[Math.max(0,i-1)];
        if(box[2]*box[3]>8*w*h)return false;
        return samples[i].some(([u,v],k)=>{
          const t=k/12,f=t*t*(3-2*t);
          return overlaps([u-width/2,v-8,width,16],box.map((n,j)=>prev[j]+(n-prev[j])*f) as Box);
        });
      })))continue;
    const id="art-"+a.id+"_name";
    const u=Math.min(478-width/2,Math.max(2+width/2,samples[0][0][0]));
    const v=Math.min(230,Math.max(10,samples[0][0][1]));
    for(const frame of view.frames)pen(frame).text(id,u,v,a.label!,"#eff8ff",10);
    hinge.label={id,sweep:{left,top,right,bottom},offsets:samples.map(row=>row.map(([x,y])=>[x-u,y-v]))};
    placed.push(sweep);
    return true;
  }
  return false;
}
// Bound each subinterval, including motion between sample times. A
// rotating corner cannot move farther than its arc length. Horizontal
// travel is monotone under smoothstep, so the endpoints bound each slab.
function crossingLift(arm:Prepared,rider:Prepared,x:number,y:number){
  const [left,top,w,h]=arm.box;
  const angles=arm.turn!.angles;
  const padding=2+Math.max(...arm.parts.map(p=>(p.stroke??0)/2));
  const radius=Math.hypot(w,h);
  let lift=0;
  for(let i=1;i<angles.length;i++){
    const a=rider.boxes[i-1],b=rider.boxes[i];
    const angle=angles[i-1]*Math.PI/180,change=(angles[i]-angles[i-1])*Math.PI/180;
    const n=Math.max(24,Math.ceil(Math.abs(change)*48));
    const slack=padding+radius*Math.abs(change)/(2*n);
    const at=(t:number)=>a[0]+(b[0]-a[0])*t*t*(3-2*t);
    for(let k=0;k<n;k++){
      const theta=angle+change*(k+.5)/n,c=Math.cos(theta),s=Math.sin(theta);
      const u=at(k/n),v=at((k+1)/n);
      const lo=Math.min(u,v)-slack,hi=Math.max(u,v)+b[2]+slack;
      const rotate=(a:number,b:number)=>[x+a*c-b*s,y+a*s+b*c];
      const l=left-x,t=top-y;
      const corners=[rotate(l,t),rotate(l+w,t),rotate(l+w,t+h),rotate(l,t+h)];
      // Clip the four edges to the rider's horizontal extent. Using the
      // whole arm's lowest corner would wrongly lift a distant stop.
      for(const [j,[px,py]] of corners.entries()){
        const [qx,qy]=corners[(j+1)%4];
        if(px>=lo && px<=hi)lift=Math.max(lift,py+slack-b[1]);
        for(const edge of [lo,hi]){
          if((px<edge)===(qx<edge))continue;
          const bottom=py+(qy-py)*(edge-px)/(qx-px);
          lift=Math.max(lift,bottom+slack-b[1]);
        }
      }
    }
  }
  return lift;
}

// A caption refers to the same role that owns the artwork. Expand
// references only after the schema has checked the named components.
function crossingNames(actors:Rig["actors"],steps:string[],prompt:string){
  const names=new Map<string,string>();
  const cargo=/\b(?:package|parcel)\b/i.exec(prompt)?.[0].toLowerCase();
  const soleCargo=cargo && actors.some(a=>a.id==="rider") &&
    !/\b(?:cart|trolley|carrier|vehicle|truck|car)\b/i.test(prompt) &&
    !actors.some(a=>a.id!=="rider" && /\b(?:cart|trolley|package|parcel)\b/i.test(a.label??""));
  const passenger=cargo??/\b(?:sailboat|boat|vehicle|car|truck|train|vessel)\b/i.exec(prompt)?.[0];
  const defaults:Record<string,string>={
    arm:/\b(?:drawbridge|deck)\b/i.test(prompt)?"Deck":/\bstop\b/i.test(prompt)?"Stop":"Arm",
    rider:passenger??"Rider",surface:"Surface",support:"Support"
  };
  for(const a of actors){
    if(!Object.hasOwn(defaults,a.id))continue;
    if(a.id==="rider" && soleCargo){
      if(!a.label || /^(?:the )?(?:cart|trolley|package|parcel|rider)$/i.test(a.label))a.label=cargo;
      if(/\b(?:cart|trolley)\b/i.test(a.label))throw Error("Conflicting identity");
    }
    if(a.id==="arm" || a.id==="rider")a.label??=defaults[a.id];
    if(a.id==="surface" && /\b(?:sailboat|boat|vessel)\b/i.test(prompt) &&
        /^(?:quay[- ]?)?(?:road|roadway|deck|highway)$/i.test(a.label??""))a.label="Water";
    if(a.label && /[\[\]]/.test(a.label))throw Error("Conflicting identity");
    const name=a.label??defaults[a.id];
    names.set(a.id,name);
  }
  const lower=(s:string)=>/^[A-Z][a-z]/.test(s)?s[0].toLowerCase()+s.slice(1):s;
  const arm=actors.find(a=>a.id==="arm")?.turn;
  for(const [i,step] of steps.entries()){
    let line=step;
    // Correct explicit pose claims only for a clearly raised or lowered
    // right-facing arm. Leave motion verbs and other subjects untouched.
    if(arm && arm.pivot[0]<50 && /\bconveyor\b/i.test(prompt)){
      const vertical=Math.sin(arm.angles[i]*Math.PI/180);
      if(Math.abs(vertical)>.5)line=line.replace(
        /(\[arm\]|\b(?:arm|gate|stop))\s+(is|stays|remains)\s+(?:up|down|raised|lowered)\b(?![- ](?:to|for|by|from)\b)/gi,
        (_,subject:string,verb:string)=>subject+" "+verb+(vertical<0?" raised":" lowered"));
    }
    if(soleCargo){
      line=line.replace(/\b(cart|trolley|parcel|package)\b/gi,m=>m[0]===m[0].toUpperCase()?cargo[0].toUpperCase()+cargo.slice(1):cargo);
    }
    steps[i]=line.replace(/\[([a-z][\w-]*)\]/gi,(_,role:string,index:number)=>{
      const name=names.get(role.toLowerCase());
      if(!name)throw Error("Conflicting identity");
      return index===0?name[0].toUpperCase()+name.slice(1):lower(name);
    });
    if(/\b(?:sailboat|boat|vessel)\b/i.test(prompt)){
      steps[i]=steps[i].replace(/\b((?:sailboat|boat|vessel)\s+)(?:rolls|drives)(?=\s+(?:across|past|through|under|forward|toward|beneath)\b)/gi,"$1glides");
    }
    if(soleCargo)steps[i]=steps[i].replace(/\b((?:package|parcel)\s+)rolls(?=\s+(?:across|past|through|under|forward|toward|beneath)\b)/gi,"$1moves");
    if(steps[i].length>240)throw Error("Conflicting identity");
  }
}
function drawWorld(view:Studio,plan:Rig,{repeated,markers,discharge,drive,belt,resizing,linear,sight,rules,index,trail}:AxisDetails,run?:ModelRun,axisPrompt?:string,hinged=false,returning=false,freePrompt="",outletSide?:"left"|"right"){
  const actors=plan.actors.map((a,i)=>prepare(plan.contact?.moving===a.id?
    {...a,poses:plan.contact.closed.map(Number)}:a,view.frames.length,run,i));
  const lookup=new Map(actors.map(a=>[a.id,a]));
  // Fit authored inlays inside the physical rim. The circular surface
  // remains visible and tangent even for rectangular or offset artwork.
  if(drive)for(const a of actors){
    const inlays=a.parts.slice(1);
    const points=inlays.flatMap(p=>p.start.flatMap(c=>c.values.flatMap((x,i,v)=>
      i%2?[]:[Math.hypot(x-50,v[i+1]-50)])));
    const k=Math.min(1,45/Math.max(1,...points));
    for(const p of inlays)for(const c of p.start)c.values=c.values.map(v=>50+(v-50)*k);
  }
  if(lookup.size!==actors.length || lookup.has("wide") || actors.reduce((n,a)=>n+a.parts.length,0)>28)
    throw Error("Use distinct ids and fewer parts");
  constrain(plan,lookup);
  const ray=sight && solveSight(lookup,sight,view.steps);
  if(outletSide)slideOutlet(lookup,outletSide,view.steps);
  const order=!run && !axisPrompt && !ray && !outletSide && !plan.contact && !plan.suspension &&
    !springStop(freePrompt) && travelOrder(freePrompt);
  const cross=order && /\b(?:at|on) (?:the )?(?:intersection|crossing)\b/i.test(freePrompt)?
    crossing(lookup,rules??[]):undefined;
  if(cross){
    // Two explicit guide bindings own the follower's entire pose.
    const head=lookup.get(cross.follower)!;
    if(head.centers)delete head.centers;
    trail??=head.id;
  }
  if(order)orderTravel(actors,view.steps,order);
  if(!run && usesTranslationTool(freePrompt) && indexedRequest(freePrompt) && !index)
    throw new RelationError("Give rig.indexing with actor, target and side to track the two different seats.");
  if(index && (order || plan.suspension || plan.contact || ray || linear || outletSide ||
    rules?.some(r=>(r.kind==="align" || r.kind==="surface" && r.gaps) &&
      [index.actor,index.target,index.mount].includes(r.actor))))
    throw new RelationError("Give indexed travel exclusive control of its two moving parts.");
  if(index?.mount && !plan.joints?.some(j=>j.spring)){
    plan.joints??=[];
    plan.joints.push({from:index.mount,to:index.actor,a:[50,100],b:[50,0],color:"#d86d32",spring:true});
  }
  if(index && /\bspring\b/i.test(freePrompt) && !plan.joints?.some(j=>j.spring))
    throw new RelationError("Join a fixed spring mount to the moving tip with a spring joint.");
  const contacts=index?[index]:rules?.filter(r=>r.kind==="surface")??[];
  if(index){
    // Bind ordinal language to the same two material features that light
    // up in the scene. Never narrate contact during the clearance hold.
    const names=/\b(?:the )?(?:notch|seat|groove|recess) ([AB])\b/gi;
    const first=/\b(?:notch|seat|groove|recess) B\b/i.test(view.steps[0])?"B":"A";
    view.steps=view.steps.map(line=>line.replace(names,(word,key:string)=>
      key===key.toUpperCase()?(key===first?"the first seat":"the second seat"):word));
    if(/\b(?:rides|riding|touches|rests|contacts|pressed|against|rubs|held (?:up )?on)\b/i.test(view.steps[2]))
      view.steps[2]="With the tip clear of the surface, the slide advances one pitch to align the next seat with the tip.";
  }
  if(contacts.length===1){
    const pair=contacts[0],tool=lookup.get(pair.actor),stock=lookup.get(pair.target);
    if(tool && stock){
      for(const a of [tool,stock,...(index?.mount?[lookup.get(index.mount)]:[])]){
        const first=a?.parts[0];
        if(first && first.start.at(-1)?.verb==="Z")first.stroke=0;
      }
      const slope=!index && sustainedContact(freePrompt) && grade(freePrompt);
      if(slope)straightFace(stock,tool,pair.side,slope,freePrompt);
    }
  }
  if(!index && sustainedContact(freePrompt) && grade(freePrompt) && contacts.length!==1)
    throw new RelationError("Use one surface constraint between the moving follower and its sloping support.");
  if(!index && !order && usesTranslationTool(freePrompt) && sustainedContact(freePrompt) &&
    !rules?.some(r=>r.kind==="surface" && r.gaps?.every(g=>g===0)))
    throw new RelationError("To keep contact, use a surface constraint with actor, target, side and gaps [0,0,0,0].");
  if(contacts.length===1 && (asksRounded(freePrompt) || view.steps.some(asksRounded))){
    const tip=lookup.get(contacts[0].actor);
    if(tip && !tip.turn && !tip.parts.some(p=>p.morph) && tip.boxes.every(b=>b[2]===tip.box[2] && b[3]===tip.box[3]))
      roundEnd(tip,contacts[0].side);
  }
  const engagement=index?indexMotion(index,lookup,plan.joints??[]):undefined;
  // Fit exposed material once for the entire sequence. Leave internal
  // paint, markings and measurements alone. A separate nose may be the
  // only layer that reaches the support.
  if(!run && contacts.length===1){
    const pair=contacts[0];
    const body=lookup.get(pair.actor);
    if(body && !body.turn && !body.parts.some(p=>p.morph) && body.parts.some(p=>!p.stroke)){
      const front=tipProfile(body,pair.side).layer;
      for(const j of new Set([0,front])){
        const layer=body.parts[j];
        if(!layer.stroke)layer.color=silhouetteInk(layer.color,view.background);
      }
    }
  }
  if(index)rules=[...rules??[],{kind:"surface",actor:index.actor,target:index.target,side:index.side,touch:[1,4]}];
  relate(lookup,plan.joints??[],view.steps,cross?.rules??rules);
  cross?.verify();
  let gauge:Prepared|undefined;
  if(!index && sustainedContact(freePrompt) && grade(freePrompt) && contacts.length===1){
    const tool=lookup.get(contacts[0].actor)!;
    const start=tool.boxes[0],end=tool.boxes.at(-1)!;
    if(Math.abs(end[0]-start[0])<2 || (end[1]-start[1])*(end[0]-start[0])*grade(freePrompt)!>=0)
      throw new RelationError("Show the follower travelling along the requested slope without reversing the elevation.");
    gauge=tool;
    groundGrade(view.steps,tool,lookup.get(contacts[0].target)!);
  }
  if(order)checkOrder(actors,order);
  if(order && cross)groundCrossing(view.steps,order,lookup.get(cross.follower)?.label);
  if(opposedQuestion(freePrompt))checkOpposition(lookup,view.steps,/\breleas\w*|reopen\w*/i.test(freePrompt));
  if(hinged)crossingNames(actors,view.steps,axisPrompt??"");
  if(hinged && lookup.has("rider")){
    const floor=groundRider(lookup.get("rider")!,lookup.get("surface")!);
    const arm=lookup.get("arm")!,post=lookup.get("support")!;
    const [x,y]=pin(arm.box,arm.turn!.pivot);
    const sweep=sweptArea(arm,x,y,Math.hypot(arm.box[2],arm.box[3]));
    // Move the pin and its mount as one. Preserve their local connection
    // and leave room for the arm's lowest point during the full sweep.
    const lift=Math.max(crossingLift(arm,lookup.get("rider")!,x,y),sweep.bottom-floor+1);
    for(const a of [arm,post]){
      a.box[1]-=lift;
      for(const box of a.boxes)box[1]-=lift;
    }
  }
  if(axisPrompt!==undefined && !hinged)resolveArrivals(actors,view.steps,axisPrompt,discharge);
  const route=axisPrompt!==undefined && !hinged?constrainFlow(actors,view.steps,markers):undefined;
  if(route){
    lookup.get("outlet")!.label??="Outlet";
    for(const a of actors)if(a.turn?.repeat)a.label??=a.id;
  }
  const turns=actors.filter(a=>a.turn);
  const hinges:Hinge[]=[];
  if(turns.length>3)throw Error("Use at most three rotating assemblies");
  for(const a of turns){
    const {angles}=a.turn!;
    if(a.to || plan.actors.find(item=>item.id===a.id)?.poses || a.parts.some(p=>p.morph) || angles.length!==view.frames.length ||
      plan.joints?.some(j=>j.from===a.id || j.to===a.id) ||
      [plan.contact?.moving,plan.contact?.fixed,plan.suspension?.load,plan.suspension?.support].includes(a.id))
      throw Error("Use a rigid, independent rotor and one angle per cue");
  }
  const boxes=actors.flatMap(a=>a.boxes);
  if(outletSide){
    const [x,y,w,h]=lookup.get("bin")!.box;
    boxes.push([x,y+h,w,56]);
  }
  // Fit the turning envelope before choosing Studio coordinates. Otherwise
  // the midpoint of a long raised arm can put the camera pivot off-canvas.
  for(const a of turns){
    const [x,y]=pin(a.box,a.turn!.pivot);
    const [u,v,w,h]=a.box;
    const r=Math.hypot(Math.max(x-u,u+w-x),Math.max(y-v,v+h-y));
    const b=sweptArea(a,x,y,r);
    boxes.push([b.left,b.top,b.right-b.left,b.bottom-b.top]);
  }
  const left=Math.min(...boxes.map(b=>b[0])),top=Math.min(...boxes.map(b=>b[1]));
  const w=Math.max(...boxes.map(b=>b[0]+b[2]))-left,h=Math.max(...boxes.map(b=>b[1]+b[3]))-top;
  const fit=Math.min(438/w,190/h);
  for(const actor of actors)actor.boxes=actor.boxes.map(([x,y,u,v])=>
    [240+(x-left-w/2)*fit,120+(y-top-h/2)*fit,u*fit,v*fit]);
  // A tiny tracer can vanish behind the bearing or blend into the
  // outlet. Keep a single circular position marker visible in fitted
  // coordinates. Never resize measured actors or multi-part subjects.
  for(const [id,radius] of markers){
    for(const b of lookup.get(id)!.boxes){
      const size=Math.max(b[2],400/radius);
      b[0]+=(b[2]-size)/2;b[1]+=(b[3]-size)/2;b[2]=b[3]=size;
    }
  }
  for(const a of turns){
    const {pivot,angles,repeat=1}=a.turn!;
    const [x,y]=pin(a.boxes[0],pivot);
    const [, ,w,h]=a.boxes[0];
    const radius=Math.max(...a.parts.flatMap(p=>p.start.flatMap(c=>c.values.flatMap((u,i,v)=>
      i%2?[]:[Math.hypot((u-pivot[0])*w/100,(v[i+1]-pivot[1])*h/100)+(p.stroke??0)/2]))));
    if(radius<2)throw Error("Empty rotor");
    const members=a.parts.map((p,i)=>markId(a.id,p,i));
    for(let k=1;k<repeat;k++)members.push("art-"+a.id+"_r"+k);
    if(drive)members.push("art-"+a.id+"_index");
    members.push("art-"+a.id+"_hub");
    const sweep=drive?{left:x-w/2-2,right:x+w/2+2,top:y-h/2-2,bottom:y+h/2+2}:sweptArea(a,x,y,radius);
    hinges.push({pivot:[round(x),round(y)],angles,sweep,members});
  }
  const bracket=hinged?hingeBracket(lookup.get("support")!,hinges[0].pivot):undefined;
  const bed=/\bconveyor\b/i.test(axisPrompt??"")?lookup.get("surface"):undefined;
  const braces=hinged?supportBraces(lookup.get("support")!,bed):[];
  const links=(plan.joints??[]).map(link=>{
    const a=lookup.get(link.from),b=lookup.get(link.to);
    if(!a || !b || a===b)throw Error("Unknown or self joint");
    const attach=(body:Prepared,p:[number,number])=>run || plan.suspension || plan.contact ||
      body.parts.some(p=>p.morph)?p:jointAnchor(body,p);
    const layer=(body:Prepared,p:[number,number])=>resizing.size && !plan.suspension && !plan.contact &&
      !body.parts.some(p=>p.morph) && body.parts.some((_,k)=>resizing.has(body.id+":"+k))?
      anchorLayer(body,p):-1;
    return {...link,a:attach(a,link.a),b:attach(b,link.b),layers:{a:layer(a,link.a),b:layer(b,link.b)}};
  });
  if(returning)checkReturnSpring(links,lookup);
  const jointSweeps=links.map(()=>({left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity}));
  const contourAt=(a:Prepared,j:number,i:number)=>{
    const disk=resizing.get(a.id+":"+j);
    return disk?parsePath(outlinePart(disk,a.boxes[i]).path):a.parts[j].start;
  };
  for(const [i,frame] of view.frames.entries()){
    const draw=pen(frame);
    braces.forEach(({x,top,bottom,width},j)=>
      draw.line("art-support_web"+j,x,top,x,bottom,"#849db7",round(width)));
    const at=(a:Prepared,x:number,y:number)=>{
      const [l,t,w,h]=a.boxes[i];
      return [round(l+w*x/100),round(t+h*y/100)] as const;
    };
    for(const a of actors){
      if(trail===a.id && !a.turn && !a.parts.some(p=>p.morph)){
        // A fixed number of segments keeps the reveal continuous on seek.
        // Anchor a crossed guide to its actual painted center.
        const anchor=(axis:"x"|"y")=>{
          const r=cross?.rules.find(r=>r.kind==="align" && r.actor===a.id && r.axis===axis);
          return r?.kind==="align"?r.self??50:50;
        };
        const points=a.boxes.map((_,k)=>pin(a.boxes[Math.min(i,k)],[anchor("x"),anchor("y")]));
        const d=points.map((p,k)=>(k?"L":"M")+p.map(round).join(" ")).join(" ");
        draw.path("art-"+a.id+"_trail",d,legibleInk("#de6528",view.background),1.5);
      }
      if(a.id==="support" && bracket)
        draw.line("art-support_bracket",...bracket,...hinges[0].pivot,"#94acc4",6);
      if(route===a){
        // Matching path verbs keep the wake attached through smoothstep,
        // including seeks. Hide future segments at the current position.
        const trace=a.boxes.map((_,j)=>{
          const [x,y,w,h]=a.boxes[Math.min(j,i)];
          return (j?"L":"M")+round(x+w/2)+" "+round(y+h/2);
        }).join(" ");
        draw.path("art-flow-trail",trace,"#b5f3ff",1.25);
      }
      const t=a.poses[i];
      for(const [j,p] of a.parts.entries()){
        const contour=contourAt(a,j,i);
        const d=contour.map(({verb,values},k)=>{
          const coords=p.morph?values.map((v,m)=>v+(p.end[k].values[m]-v)*t):values;
          const points=[];
          for(let l=0;l<coords.length;l+=2)points.push(...at(a,coords[l],coords[l+1]));
          return verb+points.join(" ");
        }).join(" ");
        const localRadius=markers.get(a.id);
        if(localRadius && !j){
          const center=at(a,50,50);
          const radius=localRadius*a.boxes[i][2]/100;
          if(radius<16){
            draw.dot("art-"+a.id+"_edge",...center,round(radius+1.8),"#102137");
            draw.dot("art-"+a.id+"_rim",...center,round(radius+.8),"#f5fbff");
          }
        }
        draw.path(markId(a.id,p,j),d,p.color,p.stroke??0);
        if(j===(repeated.get(a.id)??0) && a.turn?.repeat){
          const [x,y]=at(a,...a.turn.pivot);
          for(let k=1;k<a.turn.repeat;k++){
            const angle=2*Math.PI*k/a.turn.repeat,c=Math.cos(angle),s=Math.sin(angle);
            const copy=d.replace(/([\d.]+) ([\d.]+)/g,(_,u,v)=>{
              const dx=Number(u)-x,dy=Number(v)-y;
              return round(x+c*dx-s*dy)+" "+round(y+s*dx+c*dy);
            });
            draw.path("art-"+a.id+"_r"+k,copy,p.color,p.stroke??0);
          }
        }
      }
      if(engagement && engagement.stock===a){
        for(const [k,seat] of engagement.seats.entries()){
          const focus=i<2?engagement.first:1-engagement.first;
          const contour=seat.lip.map(([x,y],j)=>(j?"L":"M")+at(a,x,y).join(" ")).join(" ");
          draw.path(seat.id,contour,legibleInk(k===focus?"#ffb545":"#778ca5",a.parts[0].color),k===focus?2.4:1);
        }
      }
      if(drive)draw.line("art-"+a.id+"_index",...at(a,50,4),...at(a,50,17),
        legibleInk("#fff1ba",a.parts[0].color),3);
      if(a.turn)draw.dot("art-"+a.id+"_hub",...at(a,...a.turn.pivot),4,"#ccd9e5");
    }
    if(belt)draw.path("art-belt",beltPath(actors[0].boxes[i],actors[1].boxes[i]),legibleInk(belt,view.background),3);
    for(const [j,h] of hinges.entries()){
      draw.dot("art-bearing-"+j,...h.pivot,2,"#233850");
      draw.dot("art-pin-"+j,...h.pivot,1,"#ffce78");
    }
    for(const [j,link] of links.entries()){
      const a=lookup.get(link.from),b=lookup.get(link.to);
      if(!a || !b || a===b)throw Error("Unknown or self joint");
      const port=(body:Prepared,key:"a"|"b")=>{
        const k=link.layers[key];
        if(k<0)return link[key];
        const parts=[{...body.parts[k],start:contourAt(body,k,i)}];
        return jointAnchor({id:body.id,boxes:[body.boxes[i]],parts},plan.joints![j][key]);
      };
      const u=at(a,...port(a,"a")),v=at(b,...port(b,"b"));
      // The rendered endpoints already account for fitted outlines and
      // resizing. Interpolated endpoints stay inside their combined bounds.
      const sweep=jointSweeps[j];
      sweep.left=Math.min(sweep.left,u[0],v[0]);
      sweep.top=Math.min(sweep.top,u[1],v[1]);
      sweep.right=Math.max(sweep.right,u[0],v[0]);
      sweep.bottom=Math.max(sweep.bottom,u[1],v[1]);
      const tag="art-joint-"+j;
      const ink=linear && link.spring?
        legibleInk(link.color,lookup.get("rodA")!.parts[0].color):legibleInk(link.color,view.background);
      if(link.spring){
        const dx=v[0]-u[0],dy=v[1]-u[1],length=Math.hypot(dx,dy);
        if(length<4)throw Error("Collapsed spring");
        const zig=Array.from({length:9},(_,k)=>{
          const t=(k+1)/10,s=(k%2?1:-1)*Math.min(4,length/6)/length;
          return "L"+round(u[0]+dx*t-dy*s)+" "+round(u[1]+dy*t+dx*s);
        });
        draw.path(tag,"M"+u.join(" ")+" "+zig.join(" ")+" L"+v.join(" "),ink,1.8);
      }else draw.line(tag,...u,...v,ink,3);
      draw.dot(tag+"-a",...u,4,ink);
      draw.dot(tag+"-b",...v,4,ink);
    }
    if(plan.contact){
      const {fixed,moving,a,b}=plan.contact;
      draw.dot("art-switch-fixed",...at(lookup.get(fixed)!,...a),3,"#ffbf60");
      draw.dot("art-switch-moving",...at(lookup.get(moving)!,...b),3,"#f8fbfc");
    }
  }
  const geometry=view.frames.map(f=>JSON.stringify(f.filter(m=>m[0]==="path")));
  if(geometry.every(s=>s===geometry[0]) && !hinges.some(h=>new Set(h.angles).size>1))
    throw Error("Show a changing mechanism");
  // Keep a name on one side through its complete sweep. Reserve the swept
  // bounds of other labels so intermediate poses cannot exchange places.
  // Allow for the zigzag amplitude, stroke and rounded endpoint caps.
  const placed:Box[]=jointSweeps.map(({left,top,right,bottom})=>
    [left-6,top-6,right-left+12,bottom-top+12]);
  const guide=gauge && elevationGuide(view,gauge,actors);
  if(guide)placed.push(guide);
  if(outletSide)fallingStream(view,lookup.get("bin")!,lookup.get("gate")!,placed);
  if(ray)drawSight(view,ray,placed);
  if(!run && !axisPrompt && !hinges.length && springStop(freePrompt)){
    const link=links[0],slider=lookup.get(link.from)!;
    openStream(view,lookup.get(slider.dock!.target)!,slider,lookup.get(link.to)!,placed);
  }
  const widthOf=(label:string)=>[...label].reduce((sum,c)=>sum+(c.charCodeAt(0)>127?10:6),4);
  for(const [i,a] of turns.entries()){
    if(a.label && turns.length===1)followArm(view,a,hinges[i],widthOf(a.label),actors,placed);
  }
  for(const {sweep:s} of hinges)placed.push([s.left,s.top,s.right-s.left,s.bottom-s.top]);
  const byImportance=(a:Prepared)=>a===gauge || a.id===cross?.follower || a.id==="outlet" || a.id==="rider"?0:a.turn?1:2;
  for(const a of [...actors].sort((a,b)=>byImportance(a)-byImportance(b))){
    if(!a.label)continue;
    if(hinges.some(h=>h.label?.id==="art-"+a.id+"_name"))continue;
    const width=widthOf(a.label);
    const sides=drive?(a.id==="driver"?[-2,-1,1,2]:[2,1,-1,-2]):a.turn?.repeat?[-2,2,-1,1]:[1,-1,2,-2];
    // When an outer edge is tight, slide above/below labels away from the other shaft.
    const options:{side:number;shift:number;gap?:number}[]=sides.map(side=>({side,shift:0}));
    // A rising surface can project above the follower's low position.
    // Let the label travel horizontally along that edge until there is
    // space above the follower. The swept check still applies throughout.
    const ceiling=a===gauge?lookup.get(contacts[0].target)!.boxes[0][1]-10:Infinity;
    if(a===gauge)options.unshift({side:-1,shift:0});
    // Diagonal callouts clear both bars at a moving intersection.
    if(cross?.follower===a.id || a===gauge)for(const side of [-1,1])for(const sign of [-1,1])
      options.push({side,shift:sign*(a.box[2]/2+width/2+4)});
    if(belt)for(const side of [-1,1])options.push({side,shift:(a.id==="driver"?-1:1)*width*.4});
    // Wide moving objects may have a guide directly over their middle.
    // Search along the top and bottom edges before dropping their label.
    if((a.centers || outletSide || links.length) && a.boxes[0][2]>width)
      for(const gap of [12,20,28])for(const side of [-1,1])for(const sign of [-1,1])
        options.push({side,shift:sign*(a.boxes[0][2]-width)/2,gap});
    for(const {side,shift,gap=12} of options){
      // The impeller is nested in a fixed housing. Search outside the
      // housing for a label and point back to the actual swept rim.
      const housing=discharge && a.id==="rotor" && Math.abs(side)===2?lookup.get("casing"):undefined;
      const poses=(housing??a).boxes.map(([x,y,w,h])=>{
        const u=Math.min(477-width/2,Math.max(3+width/2,x+w/2+(Math.abs(side)===2?Math.sign(side)*(w/2+width/2+5):shift)));
        const v=side===-1?Math.min(y-gap,ceiling):y+h/2+(side===1?h/2+gap:0);
        return [u,v];
      });
      const x=Math.min(...poses.map(p=>p[0])),y=Math.min(...poses.map(p=>p[1]));
      const sweep:Box=[x-width/2,y-7,Math.max(...poses.map(p=>p[0]))-x+width,Math.max(...poses.map(p=>p[1]))-y+14];
      const labels:Box[]=poses.map(([x,y])=>[x-width/2,y-7,width,14]);
      if(sweep[1]<1 || sweep[1]+sweep[3]>239 || placed.some(b=>overlaps(b,sweep)) ||
        (belt && !outsideBelt(sweep,actors[0].boxes[0],actors[1].boxes[0])) ||
        actors.some(b=>{
          // A label may live inside an explicit work envelope. A large
          // contact surface is still foreground, regardless of its size.
          if(b!==a && (emptyFrame(b) || rules?.some(r=>r.kind==="inside" && r.target===b.id && r.actor===a.id)) &&
            !contacts.some(c=>c.target===b.id) && labels.every(([u,v,w,h],i)=>{
              const [l,t,bw,bh]=b.boxes[i];
              const padding=1+(b.parts[0].stroke??0)/2;
              return u>l+padding && u+w<l+bw-padding && v>t+padding && v+h<t+bh-padding;
            }))return false;
          return labels.some((next,i)=>i>0 && sweptOverlap(labels[i-1],b.boxes[i-1],next,b.boxes[i],1));
        }))continue;
      placed.push(sweep);
      if(housing){
        const [l,t,w,h]=a.boxes[0],s=Math.sign(side);
        const tip=l+w/2+s*w/2,tail=poses[0][0]-s*(width/2+1);
        const span:Box=[Math.min(tip,tail),t+h/2-1,Math.abs(tail-tip),2];
        if(lookup.get("outlet")!.boxes.some(b=>overlaps(b,span))){placed.pop();continue;}
        for(const frame of view.frames)pen(frame).path("art-rotor-guide",
          "M"+round(tail)+" "+round(t+h/2)+" L"+round(tip)+" "+round(t+h/2),
          legibleInk("#b6dcf4",view.background),1);
      }
      poses.forEach(([x,y],i)=>pen(view.frames[i]).text("art-"+a.id+"_name",x,y,a.label!,legibleInk("#eff8ff",view.background),10));
      break;
    }
  }
  if(!run && !axisPrompt && !hinges.length){
    groundTravel(actors,view.steps);
    if(!springStop(freePrompt))travelGuides(view,actors,extent);
  }
  if(!run){
    reviewAssembly(actors,view.steps,axisPrompt??freePrompt,discharge,!!drive);
    reviewRelations(actors,view.steps,links,freePrompt);
  }
  return hinges;
}

export function spatialFilm(input:unknown,baseline?:{source:Studio;run:ModelRun;paired:boolean},prompt=""){
  if(!baseline && storyQuestion(prompt)){
    const rotary=rotaryIntent(prompt);
    return rotary?rotaryFilm(input,rotary,prompt):storyboardFilm(input,prompt);
  }
  if(!baseline && signalQuestion(prompt))return signalFilm(normalizeSignalArt(input),prompt);
  const mode=!baseline && linearMode(prompt);
  let outletSide:"left"|"right"|undefined;
  if(!baseline && slidingOutlet(prompt) && !mode && !springStop(prompt) &&
    input && typeof input==="object" && "rig" in input && input.rig && typeof input.rig==="object" && "openSide" in input.rig){
    const raw=input.rig as Record<string,unknown>;
    const proposal=outletScene.parse({...input,rig:{...raw,actors:Array.isArray(raw.actors) &&
      raw.actors.length<=7?raw.actors.map(normalizePiece):raw.actors}});
    const {openSide,...rig}=proposal.rig;
    outletSide=openSide;
    input={...proposal,rig};
  }
  const linear=!!(mode && input && typeof input==="object" && Object.hasOwn(input,"drive"));
  let profile:AxisDetails["profile"];
  if(mode && linear){
    const proposed=story.omit({rig:true}).extend({steps:story.shape.steps.length(4),drive:z.unknown()}).parse(input);
    const layout=linearLayout(proposed.drive,mode,proposed.steps,normalizePart);
    profile=layout.profile;
    input={title:proposed.title,steps:layout.steps,rig:layout.rig};
  }
  if(!baseline && passageQuestion(prompt) && input && typeof input==="object" && Object.hasOwn(input,"passage"))
    input=passageLayout(input);
  if(!baseline && inclinedQuestion(prompt) && input && typeof input==="object" && Object.hasOwn(input,"incline"))
    input=inclinedLayout(input,prompt);
  const direct=input && typeof input==="object" && (Object.hasOwn(input,"driver") || Object.hasOwn(input,"actors") || Object.hasOwn(input,"casing") || Object.hasOwn(input,"arm"));
  const details:AxisDetails={linear,profile,repeated:new Map(),markers:new Map(),resizing:new Map(),
    volute:hasVolute(prompt),
    discharge:!!direct && Object.hasOwn(input as object,"casing"),
    drive:direct && Object.hasOwn(input as object,"driver")?driveKind(prompt):undefined};
  const hinged=!!direct && Object.hasOwn(input as object,"arm");
  if(!baseline && !mode && interruptedPath(prompt)){
    const raw=input && typeof input==="object" && "rig" in input?input.rig:undefined;
    if(!raw || typeof raw!=="object" || !("actors" in raw) ||
      !Array.isArray(raw.actors) || raw.actors.length!==4)throw Error("Invalid sight line");
    const proposal=sightScene.parse({...input as object,rig:{...raw,actors:raw.actors.map(normalizePiece)}});
    const {sight,...rig}=proposal.rig;
    const face=rig.actors.find(a=>a.id===sight.blocker)?.parts[0];
    if(!face || !("rect" in face) || face.stroke || face.rect.join()!=="0,0,100,100")
      throw Error("Invalid sight line");
    details.sight=sight;
    input={...proposal,rig};
  }
  if(!baseline && springStop(prompt) && direct)throw Error("Invalid spring stop");
  const plan=baseline?measuredRig.parse(input):story.parse(direct?compileAxis(input,details,hinged && needsSurface(prompt)):freeLayout(input,details,springStop(prompt),prompt));
  const scene=baseline?drawing(baseline.source.title,baseline.source.steps):
    "title" in plan?drawing(plan.title,plan.steps):undefined;
  if(!scene)throw Error("Missing cue sequence");
  if(details.finish)scene.finish=details.finish;
  else if(details.volute && details.discharge)scene.finish="alloy";
  else if(/\b(?:cutaway|cross[ -]section|sectional)\b/i.test(prompt))scene.finish="section";
  else if(/\b(?:machined|metallic|steel|machinery|hydraulic|pneumatic|bearing|crankshaft)\b/i.test(prompt))
    scene.finish="alloy";
  const design="rig" in plan?plan.rig:plan;
  if(design.paper && (!baseline || luminance(design.paper.length===4?design.paper.replace(/[^#]/g,c=>c+c):design.paper)<.09))
    scene.background=design.paper;
  if(baseline)scene.frames.forEach((frame,i)=>frame.push(...structuredClone(
    baseline.source.frames[i].filter(m=>m[1].startsWith("v-")))));
  const hinges=drawWorld(scene,design,details,baseline?.run,direct && !baseline?prompt:undefined,hinged,
    !direct && !baseline && springReturn(prompt),!direct && !baseline?prompt:"",outletSide);
  if(!baseline)for(const frame of scene.frames)for(const mark of frame)
    if(mark[0]==="text")mark[5]=legibleInk(mark[5],scene.background);
  const shots=details.index?["wide",details.index.actor,"wide",details.index.actor]:design.shots??(details.sight?
    ["wide",details.sight.blocker,details.sight.to,"wide"]:design.suspension?scene.frames.map((_,i)=>
    !i || i===scene.frames.length-1?"wide":i===1?design.suspension!.load:design.suspension!.support):undefined);
  const compose=()=>composeFilm(scene,baseline?.run,{shots,spatial:true,hinges,contact:details.contact},baseline?.paired??false);
  let composed=compose();
  const annotation=(id:string)=>/^art-(?:elevation|travel-[01]|(?:port|water|pulse|aperture)-flow)$/.test(id);
  if(!composed && scene.frames[0].some(m=>annotation(m[1]))){
    // Under the Studio byte limit, preserve every authored layer first.
    scene.frames=scene.frames.map(f=>f.filter(m=>!annotation(m[1])));
    if(scene.tracks)scene.tracks=scene.tracks.filter(t=>!("id" in t) || !annotation(t.id));
    composed=compose();
  }
  if(!composed && direct && !baseline){
    // Prefer the tracked label and the signal over secondary captions.
    scene.frames=scene.frames.map(f=>f.filter(m=>m[1]!=="art-rotor-guide" && !m[1].endsWith("_name") ||
      m[1]==="art-arm_name" || m[1]==="art-rider_name" || m[1]==="art-outlet_name"));
    composed=compose();
  }
  if(!composed && hinges.some(h=>h.label)){
    // Only a generated annotation may be omitted under the Studio limit.
    // Refit and run the same checks again on the otherwise intact scene.
    const ids=new Set(hinges.map(h=>h.label?.id));
    for(const h of hinges)delete h.label;
    scene.frames=scene.frames.map(f=>f.filter(m=>!ids.has(m[1])));
    composed=compose();
  }
  if(!composed)throw Error("Simplify the mechanism or separate its labels");
  return composed;
}
