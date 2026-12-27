import {z} from "zod";
import {checkStudio} from "@ls/catalog";
import {drawing,move,pen} from "./art.ts";
import {parsePath} from "./local-path.ts";
import {silhouetteInk} from "./visual-critic.ts";
import {drawingIssue} from "../drawing-review.ts";
import {transferCaption} from "./transfer-caption.ts";
import {checkSubscribers,deliveryLength,destination,transferRequirements} from "./transfer-intent.ts";
import {verifyTransfers} from "./transfer-state.ts";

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
  dy:z.number().min(-50).max(50).optional(),turn:z.number().min(-360).max(360).optional()
});
const transfer=z.strictObject({
  uses:z.array(z.number().int().min(1).max(5)).max(5).optional(),
  state:line(24).optional(),operation:z.enum(["forward","convert","combine"]).optional(),
  from:line(18),to:line(18),payload:line(24),effect:line(96).optional(),
  medium:z.enum(["pulse","wave","bits","power"]),bend:z.number().min(-100).max(100).optional()
});
const layer=z.strictObject({path:stroke,color:ink,solid:z.boolean().optional()});
const signalPlan=z.strictObject({
  title:line(80),paper:ink,finish:z.enum(["free","etch","wash","stencil"]).optional(),
  actors:z.array(z.strictObject({
    id:line(16),label:line(18),color:ink,x:unit,y:unit,
    icon:stroke,fill:ink.optional(),part:component.optional(),
    layers:z.array(layer).min(1).max(3).optional()
  })).min(2).max(6),
  beats:z.array(transfer).min(2).max(6)
});
type Actor=z.infer<typeof signalPlan>["actors"][number];
type Point={x:number;y:number};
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
export function signalBrief(question:string){
  const pair=outage(question);
  const goal=destination(question,pair);
  const intent=requiresMerge(question)?" Show two separate sources feeding the same processor. Only then send the combined result to the destination. Use four actors and three beats.":
    goal?" Draw one continuous chain"+(goal.source?" starting at "+goal.source:"")+
    " ending at "+goal.target+". Use that destination name as its label or ID. Stop on first delivery. Each to becomes the next from.":
    requiresFeedback(question)?" Start at the controller. Show its action reaching the controlled process, the resulting physical change reaching the sensor, then the measurement reaching the SAME controller ID. Include every named device. Explain the correction as the last local effect.":" Keep requested branches and returns.";
  const guide=signalGuide+intent+" "+transferRequirements(question)+" Prefer 3 or 4 actors unless more are necessary. Avoid extra connectors. Use a wide technical illustration. Stage equipment by physical position, split branches into tiers or curve around open space. Distinctive silhouettes, compact absolute M L Q C Z paths in 0..100, free finish, contrasting fill for closed shapes, hex colors. Give one actor a working part (path, color and small dx, dy or turn).";
  const brief=guide+" Give the main object 1-3 contrasting layers for openings, controls or internal features. Each layer has path and color. Omit solid for strokes. For filled layers set solid true and end each subpath with Z. Keep each path under 220 characters. Avoid featureless rectangles. State is an optional short ID for what travels. Preserve it across forwarding and change it for transformations. Send all inputs to a combining actor before its output. The compiler connects dependencies.";
  if(!pair)return brief;
  return brief+" The link between "+pair[0]+" and "+pair[1]+" stays down in both directions. Use those exact IDs. Show only the working route through intermediaries. Omit effect. The app explains the detour. Omit acknowledgments unless specifically requested.";
}
export function signalTool(){
  // Agent plans use automatic wiring. Internal callers can also supply
  // explicit dependencies, which must pass the same inbox checks.
  const automatic=signalPlan.extend({beats:z.array(transfer.omit({uses:true,operation:true})).min(2).max(6)});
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
const labelY=(p:Point)=>p.y+(p.y<120?-36:36);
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
      const coord=(k:keyof Point)=>between(between(a[k],c[k],t),between(c[k],b[k],t),t);
      return {x:coord("x"),y:coord("y")};
    };
    const pad=37/d;
    // The courier is sampled from this same quadratic for every frame.
    const travel=(t:number)=>at(between(pad,1-pad,t));
    const clear=Array.from({length:41},(_,i)=>at(i/40)).every(p=>
      p.x>=14 && p.x<=466 && p.y>=14 && p.y<=200 &&
      positions.every((v,k)=>(k===from || k===to || distance(v,p)>39) &&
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
  function axis(key:keyof Point,start:number,span:number){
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

function illustration(actor:Actor,p:Point){
  const parts=parsePath(actor.icon,false,true);
  const detail=actor.part && parsePath(actor.part.path,false,true);
  const layers=(actor.layers??[]).map(layer=>{
    const commands=parsePath(layer.path,false,true);
    if(layer.solid && (commands.at(-1)?.verb!=="Z" ||
      commands.some((c,i)=>i>0 && c.verb==="M" && commands[i-1].verb!=="Z")))throw Error("Open fill");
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
  const scale=(actor.part || actor.fill || layers.length?21:18.5)/radius;
  const project=(commands:typeof parts)=>commands.map(({verb,values})=>verb+values.map((v,i)=>
    Math.round((i%2?p.y:p.x)+(v-axes[i%2].mid)*scale)).join(" ")).join("");
  return {outline:project(parts),detail:detail && project(detail),scale,
    layers:layers.map(l=>({path:project(l.commands),color:l.color,solid:l.solid}))};
}

// The detail rotates about its own painted center. Keep its swept hull
// inside the reserved component area even when the icon uses tiny units.
function articulate(scene:ReturnType<typeof drawing>,frame:number,id:string,part:z.infer<typeof component>,
  scale:number,receiving:boolean){
  const u=(part.dx??0)*scale,v=(part.dy??0)*scale;
  const limit=Math.min(1,6/Math.max(1,Math.hypot(u,v)));
  move(scene,frame,{id},t=>{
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
  finish:signalPlan.shape.finish.nullable(),
  actors:z.array(signalPlan.shape.actors.element.extend({
    layers:z.array(layer.extend({solid:layer.shape.solid.nullable().transform(v=>v??false)})).max(3).nullish(),
    fill:ink.nullish(),part:component.extend({
      dx:component.shape.dx.nullable(),dy:component.shape.dy.nullable(),turn:component.shape.turn.nullable()
    }).nullish()
  })).min(2).max(6),
  beats:z.array(transfer.extend({
    uses:transfer.shape.uses.nullable(),state:transfer.shape.state.nullable(),operation:transfer.shape.operation.nullable(),
    bend:transfer.shape.bend.nullable(),effect:transfer.shape.effect.nullable(),caption:line(210).nullish()
  })).min(2).max(6)
});

export function signalFilm(input:unknown,prompt=""){
  const {title,paper,actors:units,beats:hops,finish:requested}=compatible.parse(input);
  let actors:Actor[]=units.map(({fill,part,layers,...a})=>({...a,fill:fill??undefined,layers:layers??undefined,
    part:part?{...part,dx:part.dx??0,dy:part.dy??0,turn:part.turn??0}:undefined}));
  let beats=hops.map(b=>({...b,bend:b.bend??undefined,effect:b.effect??undefined,caption:b.caption??undefined}));
  const ids=actors.map(a=>norm(a.id)),labels=actors.map(a=>norm(a.label));
  if([...ids,...labels].some(s=>!s) || [ids,labels].some(keys=>new Set(keys).size!==keys.length) ||
    labels.some((s,i)=>ids.includes(s) && ids[i]!==s))
    throw Error("Ambiguous signal identity");
  const resolve=(s:string)=>ids.includes(norm(s))?ids.indexOf(norm(s)):labels.indexOf(norm(s));
  let edges=beats.map(b=>({from:resolve(b.from),to:resolve(b.to),bend:b.bend}));
  let cycle=link(actors,edges,prompt);
  checkSubscribers(prompt,actors,edges,beats);
  const failed=outage(prompt),goal=requiresMerge(prompt)?undefined:destination(prompt,failed);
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
  verifyTransfers(actors,edges,beats,requiresFeedback(prompt)?prompt:undefined,requiresMerge(prompt));
  const {positions,routes}=arrange(actors,edges,cycle);
  const branching=edges.some(({from,to})=>edges.some(e=>e.from===from && e.to!==to));
  const finish=requested??(actors.some(a=>a.part || a.fill || a.layers)?"free":beats.some(b=>b.medium==="wave")?"wash":branching?"stencil":cycle?"etch":"wash");
  const colors=actors.map(a=>silhouetteInk(a.color,paper));
  const icons=actors.map((a,i)=>illustration(a,positions[i]));
  // An unavailable edge stays unavailable throughout this explanation.
  // Its status follows the question, never a provider's optional prose.
  const captions=beats.map((b,i)=>{
    const {from,to}=edges[i];
    const route=transferCaption(failed?{payload:b.payload}:b,actors,from,to);
    if(!failed || !goal)return route;
    if(i===0)return route+" The direct link is down, so the signal takes a detour.";
    if(i===beats.length-1)return route+" The signal reaches its destination through the alternate route.";
    return route;
  });
  const scene=drawing(title,captions,paper);
  const keys=edges.map(e=>e.from+"-"+e.to);
  for(const [i,{from,to}] of edges.entries()){
    const draw=pen(scene.frames[i]),color=colors[from],{medium,payload}=beats[i];
    routes.forEach(({path},j)=>{
      if(keys.indexOf(keys[j])!==j)return;
      const active=keys[j]===keys[i];
      if(active)path=routes[i].path;
      const visited=j<i;
      draw.path("lane-"+keys[j],path,active?color:mix(paper,colors[edges[j].from],visited?.49:.20),
        active?2.5:visited?1.6:1);
      // A symbolic carrier on the active link, never a measured trace.
      if(active && (medium==="wave" || medium==="bits")){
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
      draw.dot(id+"-base",x,y,27,paper);
      const stencil=finish==="stencil" && active;
      const closed=finish==="free" && /z/i.test(actors[j].icon);
      const face=closed?mix(paper,actors[j].fill??ink,active?.64:.28):paper;
      if(closed){
        draw.path(id+"-wash",icons[j].outline,face,0);
      }else if(finish==="free"){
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
      for(const [k,layer] of icons[j].layers.entries()){
        const key=id+"_layer"+k;
        draw.path(key,layer.path,silhouetteInk(layer.color,stencil?ink:face),layer.solid?0:1.7);
        members.push(key);
      }
      const detail=icons[j].detail,part=actors[j].part;
      if(detail && part){
        const key=id+"_f-part";
        draw.path(key,detail,silhouetteInk(part.color,stencil?ink:face),2.4);
        members.push(key);
        if(active)articulate(scene,i,key,part,icons[j].scale,j===to);
      }
      const label=actors[j].label;
      draw.text(id+"_name",x,labelY(positions[j]),label,ink,Math.min(13,Math.max(7,Math.floor(164/label.length))));
      if(active)move(scene,i,{members,pivot:[x,y]},t=>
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
    for(const delay of [2,1]){
      const key="wake-"+i+"-"+delay;
      draw.dot(key,x,y,delay===1?7:4,color);
      move(scene,i,{id:key},t=>{
        const pt=travel(Math.max(0,t-delay/12));
        return [pt.x-x,pt.y-y,0,1,Math.min(1,t*4,(1-t)*4)*(delay===1?.55:.30)];
      });
    }
    draw.dot(id+"-disc",x,y,12,color);
    draw.path(id,glyphs[medium],paper,2.4);
    const start=travel(0),heading=Math.atan2(y-start.y,x-start.x);
    move(scene,i,{members:[id+"-disc",id],pivot:[x,y]},t=>{
      const p=travel(t),q=travel(t+.001);
      const delta=Math.atan2(q.y-p.y,q.x-p.x)-heading;
      const turn=heading+Math.atan2(Math.sin(delta),Math.cos(delta));
      return [p.x-x,p.y-y,turn*180/Math.PI];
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
  if(bytes()>24576)throw Error("Signal size");
  const result=checkStudio(scene);
  if("error" in result || drawingIssue(result.data))throw Error("Signal preflight");
  return result.data;
}
