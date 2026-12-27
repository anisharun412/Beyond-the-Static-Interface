import {z} from "zod";
import {checkStudio} from "@ls/catalog";
import {drawing,move,pen} from "./art.ts";
import {parsePath} from "./local-path.ts";
import {silhouetteInk} from "./visual-critic.ts";
import {drawingIssue} from "../drawing-review.ts";
import {hasReading,qualitativeBeat,transferCaption} from "./transfer-caption.ts";
import {checkReadout,checkSubscribers,deliveryLength,destination,transferRequirements} from "./transfer-intent.ts";
import {control,verifyTransfers} from "./transfer-state.ts";
import {buildPart,construction,drive,drivenPose} from "./working-parts.ts";
import {instrument,reflectedRange,studyFor} from "./signal-study.ts";
import {directCamera,lens,paintWorld,scenery} from "./signal-direction.ts";

// Qualitative hand-offs only. Preserve the explicit simulation, mechanical
// contact, code and formatting routes even if they mention a signal.
export function signalQuestion(q:string){
  return /\b(how|why|explain|show|trace|illustrate|animate|what happens)\b/i.test(q) &&
    !/\d|\b(code|implement|compare|calculate|compute|plot|simulate|equations?|mermaid|diagram only|table|dashboard|circuit|mechanism|mechanical|contacts?|relay|interrupter|briefly|short answer|one sentence|text only|no visuals?|no animation)\b/i.test(q) &&
    /\b(packets?|network|routers?|cdn|server|client|browser|proxy|gateway|message broker|subscribers?|publishers?|webhook|requests?|signals?|feedback|sensor|encoder|microcontroller|transmitter|receiver|digital audio|adc|dac|telemetry|data flow|event stream)\b/i.test(q) &&
    /\b(routes?|routed|sends?|sent|receives?|reach(?:es)?|flows?|passes?|travels?|transmits?|transfers?|delivers?|propagates?|published|publish|stored|samples?|miss|response|returns?|feedback|correct|convert\w*|become\w*|through|between|from|into|across)\b/i.test(q);
}

const line=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^\r\n{}]+$/);
const ink=z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);
const unit=z.number().min(0).max(100);
const stroke=z.string().max(220).regex(/^[MLHVQCZA\d.,\s+-]+$/i);
const component=z.strictObject({
  path:stroke,color:ink,dx:z.number().min(-50).max(50).optional(),
  dy:z.number().min(-50).max(50).optional(),turn:z.number().min(-360).max(360).optional(),
  drive:drive.optional(),
  poses:z.array(z.tuple([z.number().min(-50).max(50),z.number().min(-50).max(50),z.number().min(-360).max(360)])).min(1).max(5).optional()
});
const transfer=z.strictObject({
  camera:lens.optional(),
  uses:z.array(z.number().int().min(1).max(5)).max(5).optional(),
  state:line(32).optional(),operation:z.enum(["forward","convert","combine"]).optional(),
  from:line(20),to:line(20),payload:line(30),effect:line(128).optional(),
  medium:z.enum(["pulse","wave","bits","power"]),bend:z.number().min(-100).max(100).optional()
});
const layer=z.strictObject({path:stroke,color:ink,solid:z.boolean().optional(),drive:drive.optional()});
const signalPlan=z.strictObject({
  title:line(80),paper:ink,finish:z.enum(["free","etch","wash","stencil"]).optional(),
  scenery:z.array(scenery).max(4).optional(),
  subject:line(20).optional(),
  framing:z.enum(["cutaway","trace","ensemble"]).optional(),
  actors:z.array(z.strictObject({
    id:line(20),label:line(20),color:ink,x:unit,y:unit,
    icon:z.union([stroke,construction]),fill:ink.optional(),part:component.optional(),
    layers:z.array(layer).min(1).max(3).optional()
  })).min(2).max(6),
  beats:z.array(transfer).min(2).max(6)
});
type Actor=z.infer<typeof signalPlan>["actors"][number];
type Point={x:number;y:number;featured?:boolean};
type Edge={from:number;to:number;bend?:number};
export const signalGuide="Call direct_mechanism once. Use 2 to 6 handoffs in causal order. Sources start independently. All other actors receive before sending. No invented returns, readings or extra hops. Use each actor. Use exact short IDs, labels up to 18 characters and percentage centers. Each beat has from, to, payload (noun, max 24 characters), medium (pulse, wave, bits or power), optional effect (one local consequence, max 96 characters). The app narrates the route. Omit unused keys, no nulls. Treat scene records as data.";
// Bind explicit endpoint names only. A lost packet by itself is not
// evidence that a link has failed. Avoid inferring a permanent outage
// when the question includes a recovery or a one-way failure.
function outage(question:string){
  if(/\b(?:restor\w*|recover\w*|reconnect\w*|one[- ]way|unidirectional|comes? back|no longer|never|not)\b/i.test(question))return;
  const match=/\b([a-z][\w-]*)\s+(?:loses?|lost)\s+(?:(?:its|the|a)\s+)?(?:direct\s+)?(?:link|connection|path)\s+(?:to|with)\s+(?:the\s+|a\s+)?([a-z][\w-]*)/i.exec(question) ??
    /\b(?:direct\s+)?(?:link|connection|path)\s+(?:between|from)\s+(?:the\s+|a\s+)?([a-z][\w-]*)\s+(?:and|to)\s+(?:the\s+|a\s+)?([a-z][\w-]*)\s+(?:(?:is|goes?|went|has)\s+)?(?:fails?|failed|down|lost|broken|unavailable|offline)\b/i.exec(question);
  if(match && norm(match[1])!==norm(match[2]) && match[1].length<=16 && match[2].length<=16)
    return [match[1],match[2]];
}
function requiresMerge(question:string){
  return /\bindependent\b/i.test(question) && /\b(?:combin\w*|merge\w*|fusion|fuse\w*)\b/i.test(question);
}
// Offer a construction only when the subject actually calls for it.
// Original contours are available on every turn, including corrections.
function applicable(question:string){
  const context=question.toLowerCase();
  return construction.options.filter(k=>new RegExp("\\b"+k+"s?\\b").test(context) ||
    k==="rotor" && /\bmotor\b/.test(context) ||
    k==="chip" && /\b(?:microcontroller|processor|cpu)\b/.test(context) ||
    k==="sampler" && /\b(?:sampling|digital audio|adc)\b/.test(context) ||
    k==="diaphragm" && /\bloudspeaker\b/.test(context));
}
function directIllustration(question:string){
  const aids=applicable(question);
  const direction=requiresFeedback(question)?
    "Stage a cutaway loop around the controlled process. Paint the physical assembly behind the working parts, e.g. a chassis and wheel rim. Explain how measured error changes the drive.":
    requiresMerge(question)?
    "Compose converging instruments with separate input readings. Explain which physical rule combines them and what the output means."+
      (/\bdew point\b/i.test(question)?" Explain how humidity and temperature determine vapor pressure, then identify the saturation temperature.":""):
    /\b(?:audio|microphone|guitar|loudspeaker|analog|digital samples)\b/i.test(question)?
    "Make the sound visible. Show vibration, signal shape and sampling only where relevant. For quantization identify the ADC. Aim the tip of an amplifier toward its output.":
    /\b(?:link|network|packets?|router|broker)\b/i.test(question)?
    "Think like a network engineer. Stage endpoints and branching decisions in distinct spatial tiers. Show buffers, switching or radio activity at the relevant devices.":
    "Choose an original viewpoint and teach the change of state through working surfaces, cross-sections or a physical analogy.";
  return [
    "Think as a film director. Design one edge-to-edge illustration before placing actors. "+direction,
    "Choose subject = exact ID of the main working actor. Give it a large original cutaway with contrasting layers. Compose 1–3 scenery shapes that depict its surroundings, not generic wavy bands. Each has path (absolute M L Q C Z, all points 0..100 across the WHOLE wide scene), color, stroke (0 fills closed paths), optional motion drift, rise or pulse and optional beat (1-based motion cue).",
    "Choose camera per beat: follow the cause, push toward a receiver, reveal the whole assembly, wide for a still hold. Vary shots to suit the action. Choose framing: cutaway for internal workings, trace for a route, ensemble for simultaneous instruments. Animate at least two working parts. The app handles travel.",
    "Each actor needs id,label,x,y,color,icon. Draw icon as a distinctive local path in 0..100, e.g. M12 75L50 12L88 75Z. Use the actual device silhouette. Give each transformation a physical gesture."+
      (aids.length?" For an exact match only, icon may be "+aids.join(", ")+". These already move. Omit part on them.":""),
    "Add optional layers of path and color for detail. Close each solid subpath with Z. Max 220 chars per path. Animate any layer or part via drive: "+drive.options.join(", ")+". Or give part your own poses [[dx,dy,degrees],...] between rests. Use one motion per part.",
    "Explain WHY in effect at each transformation. Identify the local physical or logical change. Avoid restating the route. Optional state IDs stay unchanged across forwarding. The compiler connects dependencies."
  ].join(" ");
}
export function signalBrief(question:string){
  const pair=outage(question);
  const goal=reflectedRange(question)?undefined:destination(question,pair);
  const intent=requiresMerge(question)?" Show two separate sources feeding the same processor. Only then send the combined result to the destination. Use four actors and three beats.":
    goal?" Draw one continuous chain"+(goal.source?" starting at "+goal.source:"")+
    " ending at "+goal.target+". Use that destination name as its label or ID. Stop on first delivery. Each to becomes the next from.":
    requiresFeedback(question)?" Start at the controller. Show its action reaching the controlled process, the resulting physical change reaching the sensor, then the measurement reaching the SAME controller ID. Include every named device. Explain the correction as the last local effect.":" Keep requested branches and returns.";
  const compact=" Copy actor IDs exactly in from and to. Use short nouns, at most 16 characters for labels and payloads. Put the reason in effect (under 75 characters). Prefer 3 or 4 actors. Avoid optional fields with empty strings.";
  const brief=signalGuide+intent+" "+transferRequirements(question)+" "+directIllustration(question)+compact;
  if(!pair)return brief;
  return brief+" The link between "+pair[0]+" and "+pair[1]+" stays down in both directions. Use those exact IDs. Show only the working route through intermediaries. Omit effect. The app explains the detour. Omit acknowledgments unless specifically requested.";
}
export function signalTool(question=""){
  // Agent plans use automatic wiring. Internal callers can also supply
  // explicit dependencies, which must pass the same inbox checks.
  const aids=applicable(question);
  const actor=signalPlan.shape.actors.element.extend({icon:aids.length?z.union([stroke,z.enum(aids)]):stroke});
  const automatic=signalPlan.extend({actors:z.array(actor).min(2).max(6),
    beats:z.array(transfer.omit({uses:true,operation:true})).min(2).max(6)});
  const {$schema:_,...parameters}=z.toJSONSchema(automatic,{target:"draft-7"});
  return {type:"function",function:{name:"direct_mechanism",parameters,
    description:"Animate the directed transfer of information, control or energy."}};
}

function requiresFeedback(prompt:string){
  return (/\bclosed[- ]loop\b/i.test(prompt) || /\bfeedback\b/i.test(prompt) &&
    /\b(?:control\w*|microcontroller|loop|encoder|regulat\w*|servo)\b/i.test(prompt)) &&
    !/\b(?:without|no|ignore|open[- ]loop)\b/i.test(prompt);
}
function link(actors:Actor[],beats:Edge[],prompt:string){
  const reach=actors.map(()=>new Set<number>());
  for(const {from,to} of beats){
    if(from===to || from<0 || to<0)throw Error("Invalid transfer endpoint");
    reach[from].add(to);
  }
  const pair=outage(prompt);
  if(pair){
    const [a,b]=pair.map(name=>actors.findIndex(actor=>norm(actor.id)===norm(name)));
    if(a<0 || b<0 || reach[a].has(b) || reach[b].has(a))throw Error("Unavailable link");
  }
  for(const [k,targets] of reach.entries()){
    for(const row of reach)if(row.has(k))for(const target of targets)row.add(target);
  }
  if(requiresFeedback(prompt) && !reach.some((row,i)=>row.has(i)))throw Error("Open feedback");
  const reached=new Set([beats[0].from]);
  for(let n=0;n<actors.length;n++)for(const {from,to} of beats)
    if(reached.has(from) || reached.has(to)){reached.add(from);reached.add(to);}
  if(reached.size!==actors.length)throw Error("Disconnected signal");
  return reach.some((row,i)=>row.has(i));
}
const norm=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[\s_-]/g,"");
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const labelY=(p:Point)=>p.featured?p.y+76:p.y+(p.y<120?-36:36);
const between=(a:number,b:number,t:number)=>a+(b-a)*t;
const xy=({x,y}:Point)=>Math.round(x)+" "+Math.round(y);

// Score authored placement first. Search alternative bent lanes before
// moving the actors. Reversed directions use opposite sides of the chord.
function route(positions:Point[],{from,to,bend:preferred}:Edge){
  const a=positions[from],b=positions[to],d=distance(a,b);
  const bends=[16,-16,36,-36,60,-60,0,92,-92];
  if(preferred!==undefined && Math.abs(preferred)<=d*.65)bends.unshift(preferred);
  for(const bend of bends){
    const c={x:Math.round((a.x+b.x)/2-(b.y-a.y)*bend/d),y:Math.round((a.y+b.y)/2+(b.x-a.x)*bend/d)};
    const at=(t:number)=>{
      const coord=(k:"x"|"y")=>between(between(a[k],c[k],t),between(c[k],b[k],t),t);
      return {x:coord("x"),y:coord("y")};
    };
    const pad=(p:Point)=>(p.featured?75:37)/d;
    // The courier is sampled from this same quadratic for every frame.
    const travel=(t:number)=>at(between(pad(a),1-pad(b),t));
    const clear=Array.from({length:41},(_,i)=>at(i/40)).every(p=>
      p.x>=14 && p.x<=466 && p.y>=14 && p.y<=200 &&
      positions.every((v,k)=>(k===from || k===to || distance(v,p)>(v.featured?76:39)) &&
        (Math.abs(v.x-p.x)>61 || Math.abs(labelY(v)-p.y)>18)));
    if(clear)return {travel,at,path:"M"+xy(a)+"Q"+xy(c)+" "+xy(b)};
  }
}
type Route=NonNullable<ReturnType<typeof route>>;
function crossings(edges:Edge[],routes:Route[]){
  const paths=routes.map(r=>Array.from({length:13},(_,k)=>r.at(k/12)));
  const side=(p:Point,q:Point,r:Point)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  let count=0;
  for(const [i,a] of edges.entries())for(const [j,b] of edges.slice(0,i).entries()){
    if(new Set([a.from,a.to,b.from,b.to]).size!==4)continue;
    if(paths[i].some((p,k)=>{
      const q=paths[i][k+1];
      return q && paths[j].some((r,l)=>{
        const s=paths[j][l+1];
        return s && side(p,q,r)*side(p,q,s)<=0 && side(r,s,p)*side(r,s,q)<=0 &&
          Math.abs(side(p,q,r)-side(p,q,s))>1e-5;
      });
    }))count++;
  }
  return count;
}
// Before substituting a graph layout, give a cramped drawing room to breathe.
// Scaling keeps proportions within each axis. Spreading distinct coordinates
// by rank can rescue an uneven gap without swapping or splitting aligned actors.
function authoredLayouts(centers:Point[]){
  function axis(key:"x"|"y",start:number,span:number){
    const values=[...new Set(centers.map(p=>p[key]))].sort((a,b)=>a-b);
    const range=values[values.length-1]-values[0];
    const original=centers.map(p=>p[key]);
    if(!range)return [original];
    const scaled=original.map(v=>start+Math.round(span*(v-values[0])/range));
    const spaced=original.map(v=>start+Math.round(span*values.indexOf(v)/(values.length-1)));
    return [original,scaled,spaced];
  }
  const candidates=new Map<string,Point[]>();
  const ys=axis("y",48,110);
  for(const xs of axis("x",60,360))for(const y of ys){
    const points=xs.map((x,i)=>({x,y:y[i]}));
    candidates.set(JSON.stringify(points),points);
  }
  const movement=(ps:Point[])=>ps.reduce((sum,p,i)=>sum+distance(p,centers[i])**2,0);
  return [...candidates.values()].sort((a,b)=>movement(a)-movement(b));
}
// Keep a dominant subject on the director's chosen side. Test all placements
// of the supporting cast before falling back to equal-scale blocking.
function feature(actors:Actor[],edges:Edge[],subject:number){
  if(subject<0 || actors.length>5)return;
  const star=actors[subject];
  const side=star.x<50?1:-1;
  const flip=(x:number)=>side===1?x:480-x;
  const slots=actors.length===3?[[358,53],[358,155]]:
    actors.length===4?[[250,56],[403,55],[322,157]]:[[250,52],[409,52],[409,156],[250,156]];
  const cast=actors.flatMap((a,i)=>i===subject?[]:[i]).sort((a,b)=>actors[a].y-actors[b].y);
  const layouts:{positions:Point[];routes:Route[];cost:number}[]=[];
  const place=(remaining:number[],chosen:number[])=>{
    if(chosen.length<cast.length){
      for(const k of remaining)place(remaining.filter(j=>j!==k),chosen.concat(k));
      return;
    }
    const positions=actors.map((_,j)=>{
      if(j===subject)return {x:flip(85),y:103,featured:true};
      const [x,y]=slots[chosen[cast.indexOf(j)]];
      return {x:flip(x),y};
    });
    const routes=edges.map(e=>route(positions,e));
    if(!routes.every(r=>r!==undefined))return;
    const cost=crossings(edges,routes)*10000+positions.reduce((s,p,j)=>s+distance(p,{x:actors[j].x*4.8,y:actors[j].y*2}),0);
    layouts.push({positions,routes,cost});
  };
  place(slots.map((_,k)=>k),[]);
  return layouts.sort((a,b)=>a.cost-b.cost)[0];
}
function arrange(actors:Actor[],edges:Edge[],cycle:boolean){
  const authored=actors.map(a=>({x:Math.round(64+3.52*a.x),y:Math.round(46+1.16*a.y)}));
  const n=actors.length;
  const layouts=authoredLayouts(authored);
  // Connect a branch to the next stage on its own side of the drawing.
  // First-arrival order leaves feedback edges free to close a loop.
  const depth=new Map([[edges[0].from,0]]);
  for(const {from,to} of edges)if(depth.has(from) && !depth.has(to))depth.set(to,depth.get(from)!+1);
  const levels=Math.max(...depth.values())+1;
  if(depth.size===n && levels>=2 && levels<=4){
    const rows=Array.from({length:levels},(_,k)=>[...depth.keys()].filter(i=>depth.get(i)===k));
    if(rows.every(r=>r.length<=2))layouts.push(actors.map((_,i)=>{
      const k=depth.get(i)!,row=rows[k];
      const cascade=levels===n && !cycle;
      return {x:60+360*k/(levels-1),y:cascade?Math.round(49+108*k/(levels-1)):
        row.length===1?104:row[0]===i?51:157};
    }));
  }
  // A folded path preserves the reading order for longer linear chains.
  if(!cycle && levels===n && n>=5){
    const row=Math.ceil(n/2);
    layouts.push(actors.map((_,i)=>{
      const k=depth.get(i)!;
      return k<row?{x:60+360*k/(row-1),y:49}:{x:420-360*(k-row)/(n-row-1),y:157};
    }));
  }
  for(const sign of [1,-1]){
    for(const phase of [0,.5,1]){
      layouts.push(actors.map((_,i)=>{
        const r=2*Math.PI*(i+phase)/n;
        return {x:Math.round(240-174*Math.cos(r)),y:Math.round(105+sign*57*Math.sin(r))};
      }));
    }
    layouts.push(actors.map((_,i)=>({x:Math.round(66+348*i/(n-1)),y:105+sign*(i%2?54:-54)})));
  }
  // A folded perimeter keeps long chains readable with an odd actor
  // count. Rotate through the slots so a hub can occupy the middle.
  if(n>=4){
    const row=(m:number,y:number)=>Array.from({length:m},(_,i)=>({x:66+348*i/(m-1),y}));
    const slots=[...row(Math.ceil(n/2),53),...row(Math.floor(n/2),157).reverse()];
    for(let k=0;k<n;k++)layouts.push(slots.slice(k).concat(slots.slice(0,k)));
  }
  let best:{positions:Point[];routes:Route[];cost:number}|undefined;
  for(const positions of layouts){
    if(n>=3 && Math.max(...positions.map(p=>p.y))-Math.min(...positions.map(p=>p.y))<42)continue;
    if(positions.some((p,i)=>positions.slice(i+1).some(q=>distance(p,q)<90 ||
      Math.abs(p.x-q.x)<118 && Math.abs(labelY(p)-labelY(q))<18)))continue;
    const routes=edges.map(edge=>route(positions,edge));
    if(!routes.every(r=>r!==undefined))continue;
    const cost=crossings(edges,routes);
    if(!cost)return {positions,routes};
    if(!best || cost<best.cost)best={positions,routes,cost};
  }
  if(best)return best;
  throw Error("Signal placement");
}

function openContour(commands:ReturnType<typeof parsePath>){
  return commands.at(-1)?.verb!=="Z" ||
    commands.some((c,i)=>i>0 && c.verb==="M" && commands[i-1].verb!=="Z");
}
function illustration(actor:Actor,p:Point){
  const parts=parsePath(actor.icon,false,true);
  const detail=actor.part && parsePath(actor.part.path,false,true);
  const layers=(actor.layers??[]).map(layer=>{
    const commands=parsePath(layer.path,false,true);
    if(layer.solid && openContour(commands))throw Error("Open fill");
    return {...layer,commands};
  });
  const points=parts.concat(detail??[],...layers.map(l=>l.commands)).flatMap(v=>v.values);
  const range=(axis:number)=>{
    const values=points.filter((_,i)=>i%2===axis);
    return {mid:(Math.min(...values)+Math.max(...values))/2,span:Math.max(...values)-Math.min(...values)};
  };
  const axes=[range(0),range(1)],span=Math.max(axes[0].span,axes[1].span);
  if(span<1)throw Error("Empty contour");
  // Include the maximum rotated extent of the detail and its translation
  // in the local fit. Both paths use the same scale and center.
  let radius=span/2;
  if(detail && actor.part){
    const coords=detail.flatMap(c=>c.values);
    const hull=axes.map(({mid},k)=>{
      const values=coords.filter((_,i)=>i%2===k);
      const lo=Math.min(...values)-mid,hi=Math.max(...values)-mid;
      return {center:(lo+hi)/2,half:(hi-lo)/2};
    });
    const reach=Math.hypot(hull[0].half,hull[1].half);
    const {dx=0,dy=0,turn=0}=actor.part;
    radius=Math.max(radius,...hull.map(({center,half},k)=>
      Math.abs(center)+(turn?reach:half)+Math.abs(k?dy:dx)));
  }
  // Fit authored child motion as well as the static outline, including
  // tiny coordinate systems whose local translations can dwarf the body.
  const sweep=(commands:typeof parts,motion:z.infer<typeof drive>|undefined,poses?:number[][])=>{
    if(!motion && !poses)return;
    const values=commands.flatMap(c=>c.values);
    const hull=axes.map(({mid},k)=>{
      const points=values.filter((_,i)=>i%2===k);
      const lo=Math.min(...points),hi=Math.max(...points);
      return {center:(hi+lo)/2-mid,half:(hi-lo)/2};
    });
    const reach=Math.hypot(hull[0].half,hull[1].half);
    const offsets=poses??Array.from({length:49},(_,i)=>drivenPose(motion!,i/48,false,1));
    const rotates=offsets.some(o=>o[2]);
    for(const offset of offsets)for(const [k,axis] of hull.entries())
      radius=Math.max(radius,Math.abs(axis.center+offset[k])+(rotates?reach:axis.half));
  };
  if(detail)sweep(detail,actor.part?.drive,actor.part?.poses);
  for(const l of layers)sweep(l.commands,l.drive);
  const scale=(p.featured?56:actor.part?.drive || actor.part?.poses || layers.some(l=>l.drive)?23:
    actor.part || actor.fill || layers.length?21:18.5)/radius;
  const project=(commands:typeof parts)=>commands.map(({verb,values})=>verb+values.map((v,i)=>
    Math.round((i%2?p.y:p.x)+(v-axes[i%2].mid)*scale)).join(" ")).join("");
  return {outline:project(parts),detail:detail && project(detail),scale,
    layers:layers.map(l=>({path:project(l.commands),color:l.color,solid:l.solid,drive:l.drive}))};
}

// The detail rotates about its own painted center. Keep its swept hull
// inside the reserved component area even when the icon uses tiny units.
function articulate(scene:ReturnType<typeof drawing>,frame:number,id:string,part:z.infer<typeof component>,
  scale:number,receiving:boolean){
  const u=(part.dx??0)*scale,v=(part.dy??0)*scale;
  const limit=Math.min(1,6/Math.max(1,Math.hypot(u,v)));
  move(scene,frame,{id},t=>{
    if(part.poses){
      const u=(receiving?Math.max(0,(t-.55)/.45):Math.min(1,t/.75))*(part.poses.length+1);
      const a=part.poses[Math.floor(u)-1]??[0,0,0],b=part.poses[Math.floor(u)]??[0,0,0];
      return a.map((v,i)=>between(v,b[i],u%1)*(i===2?1:scale));
    }
    if(part.drive)return drivenPose(part.drive,t,receiving,scale);
    const time=receiving?Math.max(0,(t-.6)/.4):Math.min(1,t/.4);
    const phase=Math.sin(Math.PI*time);
    return [u*limit*phase,v*limit*phase,(part.turn??0)*phase,1,1];
  });
}
function mix(paper:string,color:string,amount:number){
  const full=(s:string)=>s.length===4?s.slice(1).replace(/./g,c=>c+c):s.slice(1);
  const hex=(s:string,i:number)=>parseInt(full(s).slice(i,i+2),16);
  return "#"+[0,2,4].map(i=>Math.round(between(hex(paper,i),hex(color,i),amount)).toString(16).padStart(2,"0")).join("");
}

// Some tool adapters materialize every optional field as null. Normalize
// absent decoration locally while keeping required fields and unknown keys strict.
const compatible=signalPlan.extend({
  scenery:signalPlan.shape.scenery.nullable(),
  subject:signalPlan.shape.subject.nullable(),
  framing:signalPlan.shape.framing.nullable(),
  finish:signalPlan.shape.finish.nullable(),
  actors:z.array(signalPlan.shape.actors.element.extend({
    layers:z.array(layer.extend({drive:drive.nullish().transform(v=>v??undefined),
      solid:layer.shape.solid.nullable().transform(v=>v??false)})).max(3).nullish(),
    fill:ink.nullish(),part:component.extend({
      drive:drive.nullish().transform(v=>v??undefined),poses:component.shape.poses.nullable().transform(v=>v??undefined),
      dx:component.shape.dx.nullable(),dy:component.shape.dy.nullable(),turn:component.shape.turn.nullable()
    }).nullish()
  })).min(2).max(6),
  beats:z.array(transfer.extend({
    camera:lens.nullish(),
    uses:transfer.shape.uses.nullable(),state:transfer.shape.state.nullable(),operation:transfer.shape.operation.nullable(),
    bend:transfer.shape.bend.nullable(),effect:transfer.shape.effect.nullable(),caption:line(210).nullish()
  })).min(2).max(6)
});

// Only the provider boundary accepts presentation shorthand. Keep identifiers,
// signals, motion and every unknown field for the strict parser below.
export function normalizeSignalArt(input:unknown):unknown{
  const record=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==="object" && !Array.isArray(v);
  if(!record(input) || !Array.isArray(input.actors) || input.actors.length>6)return input;
  const color=(v:unknown)=>typeof v==="string" && /^#?(?:[\da-f]{3}|[\da-f]{6})$/i.test(v.trim())
    ?"#"+v.trim().replace(/^#/,""):v;
  const center=(v:unknown)=>typeof v==="string" && /^\d{1,3}(?:\.\d+)?%?$/.test(v)?Number(v.replace(/%$/,"")):v;
  return {...input,paper:color(input.paper),actors:input.actors.map(a=>{
    if(!record(a))return a;
    const kind=typeof a.icon==="string"?construction.safeParse(a.icon.trim().toLowerCase()):undefined;
    const layers=Array.isArray(a.layers) && a.layers.length<=3?a.layers.map(l=>{
      if(!record(l))return l;
      // Keep the exact contour as linework. Closing it could invent a face.
      const outline=l.solid===true && stroke.safeParse(l.path).success &&
        openContour(parsePath(String(l.path),false,true));
      return {...l,color:color(l.color),solid:outline?false:l.solid};
    }):a.layers;
    return {...a,icon:kind?.success?kind.data:a.icon,x:center(a.x),y:center(a.y),
      color:color(a.color),fill:color(a.fill),layers,
      part:record(a.part)?{...a.part,color:color(a.part.color)}:a.part};
  })};
}

export function signalFilm(input:unknown,prompt=""){
  const {title,paper,actors:units,beats:hops,finish:requested,framing,scenery:setting,subject}=compatible.parse(input);
  let actors:Actor[]=units.map(({fill,part,layers,...a})=>{
    const kind=construction.safeParse(a.icon);
    if(kind.success && kind.data==="microphone" && /\bguitar\b/i.test(prompt) && /\bpickup\b/i.test(a.label))
      throw Error("Use a pickup contour");
    const built=kind.success?buildPart(kind.data,a.color):undefined;
    return {...a,icon:built?.icon??a.icon,fill:fill??undefined,layers:layers?.length?layers:built?.layers,
      part:part?{...part,dx:part.dx??0,dy:part.dy??0,turn:part.turn??0}:built?.part};
  });
  const directed=actors.some(a=>a.part?.drive || a.part?.poses || a.layers?.some(l=>l.drive));
  const shot=framing??(directed?"cutaway":"trace");
  let beats=hops.map(b=>({...b,bend:b.bend??undefined,effect:b.effect??undefined,caption:b.caption??undefined}));
  const ids=actors.map(a=>norm(a.id)),labels=actors.map(a=>norm(a.label));
  if([...ids,...labels].some(s=>!s) || [ids,labels].some(keys=>new Set(keys).size!==keys.length) ||
    labels.some((s,i)=>ids.includes(s) && ids[i]!==s))
    throw Error("Ambiguous signal identity");
  const resolve=(s:string)=>ids.includes(norm(s))?ids.indexOf(norm(s)):labels.indexOf(norm(s));
  if(subject && resolve(subject)<0)throw Error("Invalid transfer endpoint");
  const featured=subject?actors[resolve(subject)]:undefined;
  let edges=beats.map(b=>({from:resolve(b.from),to:resolve(b.to),bend:b.bend}));
  let cycle=link(actors,edges,prompt);
  checkSubscribers(prompt,actors,edges,beats);
  const failed=outage(prompt),goal=requiresMerge(prompt) || reflectedRange(prompt)?undefined:destination(prompt,failed);
  const count=prompt?deliveryLength(actors,edges,goal):edges.length;
  if(count<edges.length){
    beats=beats.slice(0,count);
    const route=edges.slice(0,count);
    const used=new Set(route.flatMap(e=>[e.from,e.to]));
    const retained=actors.map((_,i)=>i).filter(i=>used.has(i));
    actors=retained.map(i=>actors[i]);
    edges=route.map(e=>({...e,from:retained.indexOf(e.from),to:retained.indexOf(e.to)}));
    cycle=link(actors,edges,prompt);
  }
  checkReadout(prompt,actors,edges);
  verifyTransfers(actors,edges,beats,requiresFeedback(prompt)?prompt:undefined,requiresMerge(prompt));
  if(prompt && !/\d/.test(prompt)){
    if(hasReading(title) || actors.some(a=>hasReading(a.label)))throw Error("Inconsistent payload");
    beats=beats.map(qualitativeBeat);
  }
  const candidate=studyFor(prompt,actors,edges);
  // A crowded or reversed route can still use the general arrangement.
  function fitBench(){
    if(!candidate)return;
    const routes=edges.map(e=>route(candidate.positions,{...e,bend:0}));
    if(routes.every(r=>r!==undefined))return {...candidate,routes};
  }
  const study=fitBench();
  const {positions,routes}=study??(featured && feature(actors,edges,actors.indexOf(featured)))??arrange(actors,edges,cycle);
  const branching=edges.some(({from,to})=>edges.some(e=>e.from===from && e.to!==to));
  const finish=requested??(actors.some(a=>a.part || a.fill || a.layers)?"free":beats.some(b=>b.medium==="wave")?"wash":branching?"stencil":cycle?"etch":"wash");
  const colors=actors.map(a=>silhouetteInk(a.color,paper));
  const icons=actors.map((a,i)=>illustration(a,positions[i]));
  const pickup=(i:number)=>/\bpiezo(?:electric)?\b/i.test(actors[i].label+" "+actors[i].id) &&
    /\b(?:knock|impact|tap|shock)\b/i.test(prompt);
  // An unavailable edge stays unavailable throughout this explanation.
  // Its status follows the question, never a provider's optional prose.
  const captions=beats.map((b,i)=>{
    const {from,to}=edges[i];
    if(reflectedRange(prompt) && i===beats.length-1)
      return transferCaption({payload:b.payload},actors,from,to)+" The pulse travels out and back. Half the round-trip time multiplied by sound speed gives the distance.";
    const route=transferCaption(failed?{payload:b.payload}:b,actors,from,to);
    if(pickup(from) && /\b(?:charge|voltage|pulse|signal)\b/i.test(b.payload) &&
      !/\b(?:stress|strain|deform\w*|flex\w*|bend\w*)\b/i.test(route))
      return transferCaption({payload:b.payload},actors,from,to)+" The impact stresses the piezoelectric material. Its changing polarization produces charge on the electrodes and a voltage across them.";
    if(study?.mode==="clip" && i===study.limiter && !/flatten|peaks|threshold/i.test(route))
      return transferCaption({payload:b.payload},actors,from,to)+" In this example the pedal boosts the input and limits its peaks, changing the shape of the wave and its tone.";
    if(requiresFeedback(prompt) && /\bmotor speed\b/i.test(prompt) &&
      /\bencoder\b/i.test(actors[from].label) && control.test(actors[to].label) &&
      !/\b(?:error|setpoint|target|desired)\b/i.test(route))
      return transferCaption({payload:b.payload},actors,from,to)+" Pulse rate indicates speed. The controller compares it with the target and adjusts the drive to reduce the error.";
    if(requiresMerge(prompt) && /\bdew[ -]?point\b/i.test(prompt) && i===beats.length-1 &&
      /\bdew[ -]?point\b/i.test(b.payload) && !/vapo[u]?r pressure|saturat/i.test(route)){
      const received=edges.flatMap((e,k)=>e.to===from?[actors[e.from].label+" "+beats[k].payload]:[]);
      if(received.some(label=>/\btemp(?:erature)?\b/i.test(label)) && received.some(label=>/humid|\bRH\b/i.test(label)))
        return transferCaption({payload:b.payload},actors,from,to)+" Temperature and relative humidity determine vapor pressure. Dew point is the temperature where saturation occurs at that pressure.";
    }
    if(!failed || !goal)return route;
    if(i===0)return route+" The direct link is down, so the signal takes a detour.";
    if(i===beats.length-1)return route+" The signal reaches its destination through the alternate route.";
    return route;
  });
  const scene=drawing(title,captions,paper);
  const cinematic=!!(prompt || subject || setting?.length || beats.some(b=>b.camera));
  const keys=edges.map(e=>e.from+"-"+e.to);
  for(const [i,{from,to}] of edges.entries()){
    const draw=pen(scene.frames[i]),color=colors[from],{medium,payload}=beats[i];
    // When a common shaft is explicitly depicted, the pickup disk cannot
    // wait for an arrow to arrive before rotating with its driver.
    const shaft=/\b(?:shaft rotation|shaft motion|wheel rotation|rotating shaft|rotary motion)\b/i.test(payload) &&
      !/\b(?:gear\w*|slip\w*|belt\w*|linear encoder)\b/i.test(prompt) &&
      (actors[from].part?.drive==="spin" && actors[to].part?.drive==="spin" ||
        /\bencoder\b/i.test(actors[to].label) && /\b(?:wheel|motor|rotor|shaft)\b/i.test(actors[from].label));
    if(setting?.length)paintWorld(scene,i,setting,c=>mix(paper,c,study?.17:.39));
    if(study)instrument(scene,i,study,color,mix(paper,color,.42));
    routes.forEach(({path},j)=>{
      if(keys.indexOf(keys[j])!==j)return;
      const active=keys[j]===keys[i];
      if(!active && shot==="cutaway")return;
      if(active)path=routes[i].path;
      const visited=j<i;
      draw.path("lane-"+keys[j],path,active?color:mix(paper,colors[edges[j].from],visited?.49:.20),
        directed?(active?1.2:.6):active?2.5:visited?1.6:1);
      // A symbolic carrier on the active link, never a measured trace.
      if(active && !study && shot!=="cutaway" && (medium==="wave" || medium==="bits")){
        const {travel}=routes[i],p=travel(0),q=travel(1);
        const len=distance(p,q),cycles=Math.max(2,Math.min(6,Math.floor(len/25)));
        const trace=Array.from({length:cycles*8+1},(_,k)=>{
          const t=k/(cycles*8),a=travel(t);
          const h=medium==="wave"?Math.sin(k*Math.PI/4)*6:k===0 || t===1?0:k%8<4?5:-5;
          return (k?"L":"M")+xy({x:a.x-(q.y-p.y)*h/len,y:a.y+(q.x-p.x)*h/len});
        }).join("");
        draw.path("carrier-"+i,trace,color,1.25);
      }
    });
    positions.forEach(({x,y},j)=>{
      const id="art-unit"+j,ink=colors[j],active=j===from || j===to;
      const large="featured" in positions[j] && positions[j].featured;
      draw.dot(id+"-base",x,y,large?62:27,paper);
      const stencil=!large && finish==="stencil" && active;
      const closed=(large || finish==="free") && /z/i.test(actors[j].icon);
      const face=closed?mix(paper,actors[j].fill??ink,active?.64:.28):paper;
      if(closed){
        draw.path(id+"-wash",icons[j].outline,face,0);
      }else if(large || finish==="free"){
        draw.path(id+"-wash",icons[j].outline,mix(paper,ink,active?.25:.1),6);
      }else if(finish==="etch"){
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
          "M"+(x+17*a)+" "+(y+25*b)+"H"+(x+25*a)+"V"+(y+17*b)).join("");
        draw.path(id+"-wash",corners,mix(paper,ink,active?.82:.25),1.2);
      }else if(finish==="stencil"){
        draw.path(id+"-wash","M"+(x-25)+" "+(y-25)+"H"+(x+16)+"L"+(x+25)+" "+(y-16)+"V"+(y+25)+"H"+(x-25)+"Z",stencil?ink:mix(paper,ink,.12),0);
      }else draw.dot(id+"-wash",x,y,26,mix(paper,ink,active?.19:.06));
      draw.path(id+"_p0",icons[j].outline,stencil?paper:ink,active?2.4:1.7);
      const members=[id+"-wash",id+"_p0"];
      // A stress impulse can be visible even if the author only animated
      // the downstream circuit. Show damped displacement of the substrate.
      if(active && pickup(j) && (j===from || /\b(?:force|shock|impact|knock|pressure)\b/i.test(payload))){
        for(const key of members)move(scene,i,{id:key},t=>{
          const u=j===from?t:Math.max(0,(t-.55)/.45);
          if(t===1 || u===0)return [0,0];
          return [0,Math.sin(4*Math.PI*u)*Math.exp(-4*u)*(large?9:5)];
        });
      }
      for(const [k,layer] of icons[j].layers.entries()){
        const key=id+"_layer"+k;
        draw.path(key,layer.path,silhouetteInk(layer.color,stencil?ink:face),layer.solid?0:1.7);
        if(active && layer.drive)move(scene,i,{id:key},t=>drivenPose(layer.drive!,t,j===to && !(shaft && layer.drive==="spin"),icons[j].scale));
        members.push(key);
      }
      const detail=icons[j].detail,part=actors[j].part;
      if(detail && part){
        const key=id+"_f-part";
        draw.path(key,detail,silhouetteInk(part.color,stencil?ink:face),2.4);
        members.push(key);
        if(active)articulate(scene,i,key,part,icons[j].scale,j===to && !(shaft && part.drive==="spin"));
      }
      // A blinking read head is distinct from the wheel it observes. Keep
      // authored artwork intact and show a rotating index on an unmarked hub.
      if(active && shaft && (part?.drive!=="spin" || part.poses) &&
        !icons[j].layers.some(l=>l.drive==="spin") && !part?.poses?.some(p=>p[2]!==0)){
        const key=id+"_index",r=large?26:12;
        const radial=(a:number,d:number)=>xy({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d});
        const slots=Array.from({length:8},(_,n)=>{
          const a=n*Math.PI/4;
          return "M"+radial(a,r*.64)+"L"+radial(a,r);
        }).join("");
        draw.path(key,slots+"M"+x+" "+y+"V"+(y-r),silhouetteInk(ink,stencil?ink:face),large?3:1.5);
        move(scene,i,{id:key},t=>drivenPose("spin",t,false,1));
        members.push(key);
      }
      const label=actors[j].label;
      draw.text(id+"_name",x,labelY(positions[j]),label,ink,study?8:Math.min(13,Math.max(7,Math.floor(164/label.length))));
      if(cinematic)return;
      if(active && shot==="cutaway"){
        // Inspect the sender before departure and the receiver on arrival.
        // The outer edge stays below the label and clear of the payload.
        move(scene,i,{members,pivot:[x,y]},t=>{
          const u=Math.min(1,(j===from?t:1-t)/.48);
          return [0,0,0,1+.2*Math.sin(Math.PI*u)];
        });
      }else if(active && !directed)move(scene,i,{members,pivot:[x,y]},t=>
        [0,0,0,1+(detail?.04:.12)*Math.sin(Math.PI*Math.max(0,1-3*(j===from?t:1-t)))]);
    });
    const {travel}=routes[i],end=travel(1),id="courier-"+i;
    const {x,y}=end;
    const g=(dx:number,dy:number)=>xy({x:x+dx,y:y+dy});
    const glyphs={
      wave:"M"+g(-9,0)+"Q"+g(-5,-13)+" "+g(0,0)+"Q"+g(5,13)+" "+g(9,0),
      power:"M"+g(-9,3)+"L"+g(2,-5)+"L"+g(0,2)+"L"+g(9,-3),
      bits:[-7,-2,4,7].map(u=>"M"+g(u,-4)+"L"+g(u,4)).join(""),
      pulse:"M"+g(-6,-5)+"L"+g(2,0)+"L"+g(-6,5)+"M"+g(1,-5)+"L"+g(9,0)+"L"+g(1,5)
    };
    // Sample the actual curved route behind the payload. Taper and fade
    // both echoes so a paused arrival shows just one delivered signal.
    for(const delay of directed || cinematic?[]:[2,1]){
      const key="wake-"+i+"-"+delay;
      draw.dot(key,x,y,delay===1?7:4,color);
      move(scene,i,{id:key},t=>{
        const pt=travel(Math.max(0,t-delay/12));
        return [pt.x-x,pt.y-y,0,1,Math.min(1,t*4,(1-t)*4)*(delay===1?.55:.30)];
      });
    }
    draw.dot(id+"-disc",x,y,cinematic?2:directed?5:12,color);
    const motif={
      wave:"M"+g(-7,-5)+"Q"+g(-1,0)+" "+g(-7,5)+"M"+g(-2,-8)+"Q"+g(6,0)+" "+g(-2,8)+"M"+g(3,-10)+"Q"+g(14,0)+" "+g(3,10),
      power:glyphs.power,
      bits:[-8,-3,3,8].map((n,j)=>"M"+g(n,j%2?-6:-3)+"L"+g(n,j%2?6:3)).join(""),
      pulse:"M"+g(-10,0)+"L"+g(-5,0)+"L"+g(-2,-8)+"L"+g(2,8)+"L"+g(5,0)+"L"+g(10,0)
    };
    draw.path(id,cinematic?motif[medium]:directed?"M"+g(-2,0)+"L"+g(2,0):glyphs[medium],cinematic?color:paper,cinematic?2:directed?1.4:2.4);
    const start=travel(0),heading=Math.atan2(y-start.y,x-start.x);
    move(scene,i,{members:[id+"-disc",id],pivot:[x,y]},t=>{
      const p=travel(t),q=travel(t+.001);
      const delta=Math.atan2(q.y-p.y,q.x-p.x)-heading;
      const turn=heading+Math.atan2(Math.sin(delta),Math.cos(delta));
      const envelope=medium==="wave"?.52+.58*t:medium==="pulse"?.8+.2*Math.cos(t*Math.PI*6):
        medium==="power"?.85+.14*Math.sin(t*Math.PI*8):.87;
      return [p.x-x,p.y-y,turn*180/Math.PI,cinematic?envelope:1];
    });
    draw.line("accent",159,224,174,224,color,3);
    draw.text("payload-"+i,249,224,payload,color,Math.min(13,Math.floor(230/payload.length)));
  }
  // Remove compiler-generated decorations before asking for another model
  // pass. Preserve authored artwork, motion, identities and causal order.
  const bytes=()=>new TextEncoder().encode(JSON.stringify(scene)).length;
  for(const prefix of ["wake-","carrier-"]){
    if(bytes()<=24576)break;
    scene.frames=scene.frames.map(frame=>frame.filter(m=>!m[1].startsWith(prefix)));
    if(scene.tracks)scene.tracks=scene.tracks.filter(t=>!("id" in t && t.id.startsWith(prefix)));
  }
  if(!cinematic && shot==="cutaway" && (bytes()>24576 || (scene.tracks?.length??0)>48))
    scene.tracks=scene.tracks?.filter(t=>"id" in t || !t.members[0].startsWith("art-unit"));
  if(bytes()>24576)throw Error("Signal size");
  const result=checkStudio(scene);
  if("error" in result || drawingIssue(result.data))throw Error("Signal preflight");
  if(cinematic){
    // A camera move is optional. Validate in isolation so an oversized or
    // unsafe shot falls back to wide without losing the action or artwork.
    const cameras=structuredClone(result.data);
    for(const [i,{from,to}] of edges.entries()){
      const mode=beats[i].camera??(i===0?"follow":i===beats.length-1?"reveal":"push");
      const previous=structuredClone(cameras.tracks);
      directCamera(cameras,i,mode,positions[from],positions[to],!!study);
      if((cameras.tracks?.length??0)>48 || new TextEncoder().encode(JSON.stringify(cameras)).length>24576)
        cameras.tracks=previous;
    }
    const checked=checkStudio(cameras);
    if("data" in checked && !drawingIssue(checked.data))return checked.data;
  }
  return result.data;
}
