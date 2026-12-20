import {z} from "zod";
import {round} from "./art.ts";
import {direction} from "./film-design.ts";
import {polygon,inset,tryInset,legibleInk} from "./visual-critic.ts";

const color=z.string().regex(/^#(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/);
const vertex=z.array(z.number().min(-100).max(100)).length(2);
const detail=z.array(z.array(z.number().min(0).max(100)).length(2)).min(2).max(12);
export const body=z.strictObject({
  label:z.string().trim().min(1).max(14).regex(/^[a-zA-Z][a-zA-Z -]*$/),
  width:z.number().min(16).max(112),height:z.number().min(24).max(116),
  color,trim:color,vertices:z.array(vertex).min(3).max(12)
});
export function chainSchema(keys?:string[],optical=false,reading=false){
  const signal=keys?z.enum(keys):z.string().regex(/^[a-zA-Z]\w{0,19}$/);
  const subject=body.extend({signal:signal.optional(),
    detail:(reading?z.unknown():detail).optional().describe("On an otherwise empty face draw a distinctive mechanism as a continuous stroke of local [x,y] points, 0..100."),
    anchor:z.tuple([z.number().min(0).max(100),z.number().min(0).max(100)]).optional()
      .describe("Preferred stage center [x,y] as percentages from top left. Increase x in path order."),
    motion:z.enum(["level","travel","pulse","light"]).optional()});
  const link=z.strictObject({color,signal:signal.optional()});
  return z.strictObject({
    bodies:z.array(optical?body:subject).min(optical?3:2).max(optical?3:4),
    links:z.array(optical?link:link.extend({travel:z.boolean().optional()
      .describe("Move a tracer along this link only for a changing progress or cumulative transfer signal.")})).min(optical?2:1).max(optical?2:3)
  });
}

export const assemblyGuide="For connected objects use film.chain with 2-4 bodies in causal order and one link per gap. Design a distinct recognizable silhouette per body. Stage each with anchor [x,y] in percent from top left, increasing x. Vary height and scale to reveal the cause, e.g. descending transfer, rising output or elevated intermediary. Keep physically aligned objects level. Give each a short label, width 60-110, height 60-110, dark color, bright trim, and 5-9 local [x,y] vertices 0..100 in boundary order. Bind changing bodies with signal (exact key) and motion: level for stores, travel for position, pulse for intensity, light for activity. Use link color and optionally a signal for changing links. Use travel:true on a link only with a cumulative transfer signal. Labels, ports and camera are compiled locally. For bodies without meters, use detail to sketch a meaningful feature of the actual object, a single stroke of 3-10 local [x,y] points. Avoid blank generic boxes.";

export const chainGuide="Author chain instead of drawing for this straight path. Use three bodies in order: source, transforming element, receiver. Give each a short recognizable label, width and height, two contrasting colors (color and trim) and a distinct original outline as 4-8 local [x,y] vertices in boundary order, coordinates 0 to 100. No numbers in labels. Exactly two links. First link has only color (steady incident power), second has color and the transmitted power signal. The compiler places components, connects ports, labels them and directs the camera.";

// Intersect the actual painted silhouette with its optical axis. The
// outside pair defines incoming/outgoing ports even on a concave body.
function outline(b:z.infer<typeof body>,x:number,y:number){
  const xs=b.vertices.map(p=>p[0]),ys=b.vertices.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys);
  const width=Math.max(...xs)-left,height=Math.max(...ys)-top;
  if(!width || !height)throw Error("Flat silhouette");
  const points=polygon(b.vertices.map(([a,c])=>[
    round(x+b.width*((a-left)/width-.5)),round(y+b.height*((c-top)/height-.5))
  ]));
  let area=0;
  const hits:number[]=[];
  for(const [i,[a,c]] of points.entries()){
    const [u,v]=points[(i+1)%points.length];
    area+=a*v-c*u;
    if((c>y)!==(v>y))hits.push(a+(y-c)*(u-a)/(v-c));
  }
  const start=round(Math.min(...hits)),end=round(Math.max(...hits));
  if(hits.length<2 || end-start<5 || Math.abs(area)<b.width*b.height*.2)
    throw Error("Ambiguous ports");
  return {points,x,y,path:points.map(([u,v],i)=>(i?"L":"M")+u+" "+v).join(" ")+" Z"};
}

type Face=ReturnType<typeof outline>;
// The outermost crossing towards the neighbour is the visible port,
// including on a notched or concave surface. Work in the link's frame.
function port(from:Face,to:Face){
  const slope=(to.y-from.y)/(to.x-from.x);
  const hits:number[]=[];
  for(const [i,[x,y]] of from.points.entries()){
    const [u,v]=from.points[(i+1)%from.points.length];
    const a=y-from.y-slope*(x-from.x),b=v-from.y-slope*(u-from.x);
    if(Math.abs(a)<1e-8)hits.push(x);
    if(a*b<0)hits.push(x+a*(u-x)/(a-b));
  }
  if(!hits.length || Math.max(...hits)-Math.min(...hits)<5)return;
  const x=to.x>from.x?Math.max(...hits):Math.min(...hits);
  return [round(x),round(from.y+slope*(x-from.x))];
}

type Subject=z.infer<typeof body>&{anchor?:[number,number]};
function stage(bodies:Subject[]){
  // Reserve the label footprint as part of each cell. Project authored
  // anchors into feasible intervals, leaving space for every later body.
  const half=bodies.map(b=>Math.max(Math.min(b.width,bodies.length===4?86:112)/2,b.label.length*4.5));
  const room=464-bodies.length*116;
  const weight=bodies.reduce((sum,b)=>sum+b.width,0);
  const centers:number[]=[];
  let cursor=8;
  for(const [i,b] of bodies.entries()){
    const cell=116+room*b.width/weight;
    const desired=b.anchor?b.anchor[0]*4.8:cursor+cell/2;
    const min=i?centers[i-1]+half[i-1]+half[i]+16:half[i]+10;
    const max=470-half[i]-half.slice(i+1).reduce((sum,h)=>sum+2*h+16,0);
    if(max<min)throw Error("No room for labels");
    centers.push(round(Math.max(min,Math.min(max,desired))));
    cursor+=cell;
  }
  // Attenuate a steep pitch only if the ray misses a silhouette or
  // would paint over a caption. At zero pitch the original axis is safe.
  for(const pitch of [1,.65,.35,0]){
    const faces=bodies.map((b,i)=>{
      const desired=b.anchor?Math.min(143-b.height/2,Math.max(9+b.height/2,b.anchor[1]*1.52)):75;
      const x=centers[i],y=round(75+(desired-75)*pitch);
      const width=Math.min(b.width,2*half[i]);
      return outline({...b,width},x,y);
    });
    const labels=faces.map(({x,y},i)=>({x,y:round(y+bodies[i].height/2+15),text:bodies[i].label}));
    const rays=[];
    for(const [i,a] of faces.slice(0,-1).entries()){
      const b=faces[i+1],start=port(a,b),end=port(b,a);
      if(!start || !end || end[0]-start[0]<12)break;
      const at=(x:number)=>a.y+(x-a.x)*(b.y-a.y)/(b.x-a.x);
      if(labels.some(({x,y,text})=>{
        const left=Math.max(start[0],x-text.length*4.5-5);
        const right=Math.min(end[0],x+text.length*4.5+5);
        return left<=right && Math.max(at(left),at(right))>=y-13 && Math.min(at(left),at(right))<=y+13;
      }))break;
      rays.push({start,end});
    }
    if(rays.length===bodies.length-1)return {faces,labels,rays};
  }
  throw Error("No unobstructed connection");
}

// Fit an independent subject beside the instrument. Its visual identity
// survives the loss of optional scenery, with light driven by the reading.
export function besideGauge(subject:z.infer<typeof body>,box:number[],signal:string){
  const [g,,w]=box;
  const left=g>480-g-w;
  const room=left?g:480-g-w;
  const x=round(left?room/2:480-room/2);
  const height=Math.min(116,subject.height*1.25);
  const width=Math.min(room-28,subject.width*1.6);
  const face=outline({...subject,width,height},x,79);
  const inset=outline({...subject,width:width*.88,height:height*.84},x,79);
  return {label:{x,y:151,text:subject.label},layer:{id:"subject",parts:[
    {kind:"path",path:face.path,color:subject.trim},
    {kind:"path",path:inset.path,color:subject.color,signal},
    {kind:"path",path:face.path,color:"#bfd5df",size:1}
  ]}};
}

export function connectedFilm(input:unknown,keys:string[],transmitted?:string){
  const {chain:{bodies,links},paper,shots,readouts}=direction.extend({
    chain:chainSchema(keys,!!transmitted,true),paper:color.optional()
  }).parse(input);
  if(links.length!==bodies.length-1 || new Set(bodies.map(b=>b.label.toLowerCase())).size!==bodies.length)
    throw Error("Expected distinct components and one link per gap");
  if(transmitted && (bodies.length!==3 || links[0].signal || links[1].signal!==transmitted))
    throw Error("Bind only the outgoing beam to the transmitted power");
  const {faces,labels,rays}=stage(bodies);
  const spans=links.map((link,i)=>{
    const {signal}=link;
    const color=legibleInk(transmitted?links[0].color:link.color,"#0a1629");
    const {start,end}=rays[i];
    if("travel" in link && link.travel){
      if(!signal)throw Error("Tracer needs a signal");
      return {id:"span"+i,parts:[{kind:"flow",path:"M"+start.join(" ")+" L"+end.join(" "),color,size:4,signal}]};
    }
    return {id:"span"+i,parts:[{kind:"line",box:[...start,...end],color,size:7,signal}]};
  });
  const components=bodies.map((b,i)=>{
    const {color}=b,trim=legibleInk(b.trim,color);
    const {path,points}=faces[i];
    const signal="signal" in b?b.signal:undefined;
    const motion="motion" in b?b.motion:undefined;
    if(motion && !signal)throw Error("Missing component signal");
    const ports=[...(i?[rays[i-1].end]:[]),...(i<links.length?[rays[i].start]:[])];
    const parts:Record<string,unknown>[]=[
      {kind:"path",path,color,signal:!motion || motion==="light"?signal:undefined},{kind:"path",path,color:trim,size:1.6},
      ...ports.map(([u,v])=>({kind:"disc",color:trim,box:[round(u-4),round(v-4),8,8]}))
    ];
    if(motion && motion!=="light"){
      const [l,t,w,h]=inset(points);
      const ink=legibleInk(b.trim,"#0a1629");
      parts.push({kind:"rect",box:[l,t,w,h],color:"#0a1629",size:2});
      if(motion==="travel"){
        const size=Math.min(5,h/4,w/5);
        parts.push({kind:motion,signal,box:[l+size,t+h/2,l+w-size,t+h/2],color:ink,size});
      }else parts.push({kind:motion,signal,box:[l+1,t+1,w-2,h-2],color:ink});
    }else if("detail" in b && b.detail){
      // A decorative stroke stays inside the face and cannot cover a
      // measurement. A narrow face can still serve as a valid silhouette.
      const sketch=detail.safeParse(b.detail);
      const box=tryInset(points);
      if(box && sketch.success){
        const [l,t,w,h]=box;
        const stroke=sketch.data.map(([u,v],j)=>(j?"L":"M")+round(l+w*u/100)+" "+round(t+h*v/100)).join(" ");
        parts.push({kind:"path",path:stroke,color:trim,size:2});
      }
    }
    return {id:"body"+i,parts};
  });
  return {labels,proposal:{paper,shots,readouts,drawing:[...spans.filter(s=>s.parts[0].kind!=="flow"),
    ...components,...spans.filter(s=>s.parts[0].kind==="flow")]}};
}
