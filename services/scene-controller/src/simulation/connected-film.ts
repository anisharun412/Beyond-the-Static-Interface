import {z} from "zod";
import {round} from "./art.ts";
import {direction} from "./film-design.ts";

const color=z.string().regex(/^#(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/);
const vertex=z.array(z.number().min(-100).max(100)).length(2);
export const body=z.strictObject({
  label:z.string().trim().min(1).max(14).regex(/^[a-zA-Z][a-zA-Z -]*$/),
  width:z.number().min(16).max(112),height:z.number().min(24).max(116),
  color,trim:color,vertices:z.array(vertex).min(3).max(12)
});
export function chainSchema(keys?:string[]){
  const signal=keys?z.enum(keys):z.string().regex(/^[a-zA-Z]\w{0,19}$/);
  return z.strictObject({
    bodies:z.array(body).min(2).max(4),
    links:z.array(z.strictObject({color,signal:signal.optional()})).min(1).max(3)
  });
}

export const chainGuide="Author chain instead of drawing for this straight path. Use three bodies in order: source, transforming element, receiver. Give each a short recognizable label, width and height, two contrasting colors (color and trim) and a distinct original outline as 4-8 local [x,y] vertices in boundary order, coordinates 0 to 100. No numbers in labels. Exactly two links. First link has only color (steady incident power), second has color and the transmitted power signal. The compiler places components, connects ports, labels them and directs the camera.";

// Intersect the actual painted silhouette with its optical axis. The
// outside pair defines incoming/outgoing ports even on a concave body.
function outline(b:z.infer<typeof body>,x:number,y:number){
  const xs=b.vertices.map(p=>p[0]),ys=b.vertices.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys);
  const width=Math.max(...xs)-left,height=Math.max(...ys)-top;
  if(!width || !height)throw Error("Flat silhouette");
  const points=b.vertices.map(([a,c])=>[
    round(x+b.width*((a-left)/width-.5)),round(y+b.height*((c-top)/height-.5))
  ]);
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
  return {start,end,path:points.map(([u,v],i)=>(i?"L":"M")+u+" "+v).join(" ")+" Z"};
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
  const {chain:{bodies,links},paper}=z.strictObject({
    chain:chainSchema(keys),paper:color.optional(),shots:direction.shape.shots
  }).parse(input);
  if(links.length!==bodies.length-1 || new Set(bodies.map(b=>b.label.toLowerCase())).size!==bodies.length)
    throw Error("Expected distinct components and one link per gap");
  if(transmitted && (bodies.length!==3 || links[0].signal || links[1].signal!==transmitted))
    throw Error("Bind only the outgoing beam to the transmitted power");
  const cell=464/bodies.length,y=75;
  const silhouettes=bodies.map((b,i)=>{
    const x=8+cell*(i+.5);
    return {...outline({...b,width:Math.min(b.width,cell-30)},x,y),x};
  });
  const spans=links.map(({signal,color},i)=>({
    id:"span"+i,parts:[{kind:"line",box:[silhouettes[i].end,y,silhouettes[i+1].start,y],color,size:7,signal}]
  }));
  const components=bodies.map(({color,trim},i)=>{
    const {path,start,end}=silhouettes[i];
    const ports=[...(i?[start]:[]),...(i<links.length?[end]:[])];
    return {id:"body"+i,parts:[
      {kind:"path",path,color},{kind:"path",path,color:trim,size:1.6},
      ...ports.map(u=>({kind:"disc",color:trim,box:[round(u-4),y-4,8,8]}))
    ]};
  });
  const labels=bodies.map((b,i)=>({x:round(silhouettes[i].x),y:150,text:b.label}));
  return {labels,proposal:{paper,drawing:[...spans,...components]}};
}
