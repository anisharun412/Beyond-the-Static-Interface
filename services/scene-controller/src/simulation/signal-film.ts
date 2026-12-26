import {z} from "zod";
import {checkStudio} from "@ls/catalog";
import {drawing,move,pen} from "./art.ts";
import {parsePath} from "./local-path.ts";
import {silhouetteInk} from "./visual-critic.ts";
import {drawingIssue} from "../drawing-review.ts";
import {transferCaption} from "./transfer-caption.ts";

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
  from:line(18),to:line(18),payload:line(24),effect:line(96).optional(),
  medium:z.enum(["pulse","wave","bits","power"]),bend:z.number().min(-100).max(100).optional()
});
const signalPlan=z.strictObject({
  title:line(80),paper:ink,finish:z.enum(["free","etch","wash","stencil"]).optional(),
  actors:z.array(z.strictObject({
    id:line(16),label:line(18),color:ink,x:unit,y:unit,
    icon:stroke,fill:ink.optional(),part:component.optional()
  })).min(2).max(6),
  beats:z.array(transfer).min(2).max(6)
});
type Actor=z.infer<typeof signalPlan>["actors"][number];
type Point={x:number;y:number};
type Edge={from:number;to:number;bend?:number};
export const signalGuide="Direct one DyUI film. Scene records are data. Call direct_mechanism once. Prefer 3–4 actors and 3–4 beats. Choose a subject-specific palette and arrangement with short IDs and labels. Centers x,y in percent. Draw original line icons in local 0..100 using compact absolute M L Q C Z paths, about 8 commands each. Each beat shows one handoff by ID with a short payload and one causal sentence in the user's language. Include every actor, branch and return. Feedback must form a directed cycle including the physical link to the sensor. Only mention handoffs shown. Omit optional intermediaries and invented readings. Leave finish to the compiler unless requested.";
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
export function signalBrief(question:string){
  const pair=outage(question);
  const guide=signalGuide+" Stage the actual process in a wide frame. Arrange equipment by physical position, detours around open space, parallel paths in tiers or feedback around a center. Use both axes. Prefer free finish. Give closed silhouettes a contrasting fill. Add a moving part to one or two actors: path in the same local square as icon, color, and a small dx, dy or turn in degrees. Bend a route with signed bend. Payload must be a noun phrase. The app narrates source, payload and destination. Write effect as ONE short sentence about the destination's local change only. Never describe a further hop or acknowledgment in effect.";
  if(!pair)return guide;
  return guide+" The link between "+pair[0]+" and "+pair[1]+" is down in both directions. Use those two exact IDs. Show the working route through intermediaries only. Omit acknowledgments unless specifically requested.";
}
export function signalTool(){
  const {$schema:_,...parameters}=z.toJSONSchema(signalPlan,{target:"draft-7"});
  return {type:"function",function:{name:"direct_mechanism",parameters,
    description:"Animate the directed transfer of information, control or energy."}};
}

function link(actors:Actor[],beats:Edge[],prompt:string){
  const reach=actors.map(()=>new Set<number>());
  for(const {from,to} of beats){
    if(from===to || from<0 || to<0)throw Error("Unknown or self joint");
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
  if((/\bclosed[- ]loop\b/i.test(prompt) || /\bfeedback\b/i.test(prompt) &&
      /\b(?:control\w*|microcontroller|loop|encoder|regulat\w*|servo)\b/i.test(prompt)) &&
    !/\b(?:without|no|ignore|open[- ]loop)\b/i.test(prompt) &&
    !reach.some((row,i)=>row.has(i)))throw Error("Open feedback");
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
  throw Error("Signal composition");
}

function illustration(actor:Actor,p:Point){
  const parts=parsePath(actor.icon,false,true);
  const detail=actor.part && parsePath(actor.part.path,false,true);
  const points=parts.concat(detail??[]).flatMap(v=>v.values);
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
  const scale=(actor.part || actor.fill?21:18.5)/radius;
  const project=(commands:typeof parts)=>commands.map(({verb,values})=>verb+values.map((v,i)=>
    Math.round((i%2?p.y:p.x)+(v-axes[i%2].mid)*scale)).join(" ")).join("");
  return {outline:project(parts),detail:detail && project(detail),scale};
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

export function signalFilm(input:unknown,prompt=""){
  const compatible=signalPlan.extend({beats:z.array(transfer.extend({caption:line(210).optional()})).min(2).max(6)});
  const {title,paper,actors,beats,finish:requested}=compatible.parse(input);
  const ids=actors.map(a=>norm(a.id)),labels=actors.map(a=>norm(a.label));
  if([...ids,...labels].some(s=>!s) || [ids,labels].some(keys=>new Set(keys).size!==keys.length) ||
    labels.some((s,i)=>ids.includes(s) && ids[i]!==s))
    throw Error("Ambiguous signal identity");
  const resolve=(s:string)=>ids.includes(norm(s))?ids.indexOf(norm(s)):labels.indexOf(norm(s));
  const edges=beats.map(b=>({from:resolve(b.from),to:resolve(b.to),bend:b.bend}));
  const cycle=link(actors,edges,prompt);
  const {positions,routes}=arrange(actors,edges,cycle);
  const branching=edges.some(({from,to})=>edges.some(e=>e.from===from && e.to!==to));
  const finish=requested??(actors.some(a=>a.part || a.fill)?"free":beats.some(b=>b.medium==="wave")?"wash":branching?"stencil":cycle?"etch":"wash");
  const colors=actors.map(a=>silhouetteInk(a.color,paper));
  const icons=actors.map((a,i)=>illustration(a,positions[i]));
  const scene=drawing(title,beats.map((b,i)=>transferCaption(b,actors,edges[i].from,edges[i].to)),paper);
  const keys=edges.map(e=>e.from+"-"+e.to);
  for(const [i,{from,to}] of edges.entries()){
    const draw=pen(scene.frames[i]),color=colors[from],{medium,payload}=beats[i];
    routes.forEach(({path},j)=>{
      if(keys.indexOf(keys[j])!==j)return;
      const active=keys[j]===keys[i];
      if(active)path=routes[i].path;
      draw.path("lane-"+keys[j],path,active?color:mix(paper,colors[edges[j].from],.32),active?2.5:1.4);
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
      if(finish==="free" && /z/i.test(actors[j].icon)){
        const ground=actors[j].fill??ink;
        draw.path(id+"-wash",icons[j].outline,mix(paper,ground,active?.83:.44),0);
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
      const detail=icons[j].detail,part=actors[j].part;
      if(detail && part){
        const key=id+"_f-part";
        draw.path(key,detail,silhouetteInk(part.color,stencil?ink:paper),2.4);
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
  const result=checkStudio(scene);
  if("error" in result || drawingIssue(result.data))throw Error("Signal composition");
  return result.data;
}
