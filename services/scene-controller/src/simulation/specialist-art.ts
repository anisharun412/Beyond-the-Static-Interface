import {z} from "zod";
import {motionBinding} from "./motion-bindings.ts";
import {direction,layerCommands,layerSchema} from "./film-design.ts";
import {round} from "./art.ts";
import {chainSchema,body,besideGauge} from "./connected-film.ts";
import {measuredRig} from "./spatial-film.ts";
import type {Model} from "@ls/simulation";

// One declaration per shape. The broker supplies the motion target from
// the enclosing shape, so the specialist never has to repeat its ID.
const motion=motionBinding.omit({id:true});
const coord=z.number().min(0).max(480);
const shape=z.strictObject({
  id:motionBinding.shape.id,
  kind:z.enum(["rect","circle","line","path"]),
  color:z.string().regex(/^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/),
  x:coord.optional(),y:coord.optional(),width:coord.optional(),height:coord.optional(),
  radius:coord.optional(),x2:coord.optional(),y2:coord.optional(),
  path:z.string().min(1).max(320).optional(),stroke:coord.optional(),
  motion:motion.optional()
});
const design=z.strictObject({parts:z.array(shape).min(1).max(32)});

// Some tool adapters put raw line breaks inside strings or a trailing
// comma after the last value. Normalize only those separators. Never
// infer missing fields, close a truncated string, or extract a JSON prefix.
export function drawingArguments(raw:string):unknown{
  try{return JSON.parse(raw);}
  catch(error){
    if(!/[\r\n\t,]/.test(raw))throw error;
    let quoted=false,escaped=false,output="";
    for(let i=0;i<raw.length;i++){
      const c=raw[i];
      if(!quoted && c===","){
        let j=i+1;
        while(j<raw.length && /[ \t\r\n]/.test(raw[j]))j++;
        if((raw[j]==="]" || raw[j]==="}") && /[\d"\]}el]/.test(raw.slice(0,i).trimEnd().at(-1)??""))continue;
      }
      if(escaped){
        escaped=false;
        output+=c;
      }else if(quoted && c==="\\"){
        escaped=true;
        output+=c;
      }else{
        if(c==='"')quoted=!quoted;
        output+=quoted && /[\r\n\t]/.test(c)?JSON.stringify(c).slice(1,-1):c;
      }
    }
    return JSON.parse(output);
  }
}

const sheet=z.strictObject({drawing:z.string().min(1).max(8192),details:z.string().max(4096).optional(),
  alternate:z.string().max(2048).optional(),paper:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()});
// Give the reserve design a separate encoding. Its boxes have no provider
// IDs, expression language, separators or references to the main drawing.
const tile=z.strictObject({
  kind:z.enum(["rect","disc","column","thermometer"]),
  x:coord,y:coord,width:coord.positive(),height:coord.positive(),color:shape.shape.color,
  signal:z.string().regex(/^[a-zA-Z]\w{0,19}$/).optional(),
  dx:z.number().min(-480).max(480).optional(),dy:z.number().min(-174).max(174).optional()
});
const reserve=z.array(tile).min(2).max(8);
function reserveDrawing(input:unknown){
  const parsed=reserve.safeParse(input);
  if(!parsed.success)return;
  const rows:string[]=[];
  for(const [i,{kind,x,y,width:w,height:h,color,signal,dx=0,dy=0}] of parsed.data.entries()){
    const id="part"+i;
    if(kind==="column" || kind==="thermometer"){
      if(!signal || dx || dy)return;
      rows.push([kind,id,kind==="column"?x:x+w/2,y,w,h,color,signal].join(" "));
    }else{
      if(!!signal!==!!(dx||dy))return;
      if(signal)rows.push(["shift",signal,dx,dy].join(" "));
      rows.push((kind==="disc"?["circle",id,x+w/2,y+h/2,Math.min(w,h)/2,color]:
        ["rect",id,x,y,w,h,color]).join(" "));
      if(signal)rows.push("end");
    }
  }
  return rows.join(";");
}
export function visualParameters(keys:string[],angles:string[]=[],connected=false){
  if(connected)return filmParameters(keys,undefined,false,true);
  if(angles.length){
    const {$schema:_,...parameters}=z.toJSONSchema(direction.extend({
      rotation:rotationSchema(angles),drawing:layerSchema(keys),
      paper:sheet.shape.paper
    }),{target:"draft-7"});
    return parameters;
  }
  const {$schema:_,...parameters}=z.toJSONSchema(direction.extend({
    drawing:layerSchema(keys).describe("Back to front. Only animated parts or moving layers take signal. Signal keys: "+keys.join(", ")),
    alternate:z.array(tile.extend({signal:z.enum(keys).optional()})).min(2).max(8)
      .describe("Independent illustration. Each object uses a top-left bounding box. Column and thermometer need signal. To move rect or disc set signal and dx or dy. Omit motion fields for fixed objects."),
    paper:sheet.shape.paper.describe("Optional dark canvas color #RRGGBB chosen for this subject.")
  }),{target:"draft-7"});
  return parameters;
}

export function assemblyParameters(keys:string[]){
  const {$schema:_,...parameters}=z.toJSONSchema(z.strictObject({
    chain:chainSchema(keys),paper:sheet.shape.paper
  }),{target:"draft-7"});
  return parameters;
}

// The director can describe geometry in the same response as the model.
// Its keys are unknown until execution. Verification still uses the actual
// changing signals, just like a separately authored visual proposal.
export type Instruments={kind:"column"|"thermometer";keys:string[]};
function gaugeSchema(spec:Instruments){
  return z.array(z.strictObject({signal:z.enum(spec.keys),box:z.array(coord).length(4),color:shape.shape.color}))
    .length(spec.keys.length);
}

function rotationSchema(angles?:string[]){
  const v=z.number().min(-100).max(100);
  return z.strictObject({
    signal:angles?z.enum(angles):z.string().regex(/^[a-zA-Z]\w{0,19}$/),
    x:coord,y:z.number().min(0).max(174),radius:z.number().min(12).max(80),
    color:shape.shape.color,hub:shape.shape.color,
    vertices:z.array(z.array(v).length(2)).min(3).max(16)
      .describe("Original filled outline at zero degrees. Local [x,y] pairs from -100 to 100. Bounding box centered on the axle. Use an asymmetric shape.")
  });
}

// Keep angular geometry independent of optional scenery. Normalizing one
// contour preserves its proportions and orientation across every sample.
export function rotationFilm(input:unknown,angles:string[]){
  const {rotation,drawing,...plan}=z.strictObject({
    rotation:rotationSchema(angles),drawing:z.unknown(),shots:z.unknown().optional(),
    readouts:z.unknown().optional(),paper:z.unknown().optional()
  }).parse(input);
  const {signal,x,y,radius,color,hub,vertices}=rotation;
  if(x<radius || x+radius>480 || y<radius || y+radius>174)throw Error("Rotation outside stage");
  const center=[0,1].map(i=>{
    const values=vertices.map(p=>p[i]);
    return (Math.max(...values)+Math.min(...values))/2;
  });
  const local=vertices.map(([a,b])=>[a-center[0],b-center[1]]);
  const area=local.reduce((sum,[a,b],i)=>{
    const [c,d]=local[(i+1)%local.length];
    return sum+a*d-b*c;
  },0);
  const reach=Math.max(...local.map(([a,b])=>Math.hypot(a,b)));
  if(!reach || Math.abs(area)<reach*reach*.02 || color.toLowerCase()===hub.toLowerCase())
    throw Error("Degenerate rotating subject");
  // Preserve a fixed angular reference even when every optional background
  // layer fails. The artwork remains inside the calibrated aperture.
  const scale=(radius*.79)/reach;
  const path=local.map(([a,b],i)=>(i?"L":"M")+round(x+scale*a)+" "+round(y+scale*b)).join(" ")+" Z";
  const r=round(radius*.1);
  const subject={id:"rotor",parts:[{kind:"spin",path,signal,color},
    {kind:"disc",color:hub,box:[round(x-r),round(y-r),2*r,2*r]}]};
  const ticks=Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6;
    const at=(k:number)=>round(x+radius*k*Math.cos(a))+" "+round(y+radius*k*Math.sin(a));
    return "M"+at(i%3?.9:.82)+"L"+at(.97);
  });
  const reference={id:"azimuth",parts:[
    {kind:"disc",box:[x-radius,y-radius,2*radius,2*radius],color:"#1d3448"},
    ...[0,6].map(i=>({kind:"path",path:ticks.slice(i,i+6).join(""),color:"#a9cadf",size:1})),
    {kind:"line",box:[x+radius*.82,y,x+radius*.97,y],color:hub,size:2}
  ]};
  const core={...plan,drawing:[reference,subject]};
  return {core,full:{...plan,drawing:[...(Array.isArray(drawing)?drawing:[drawing]),...core.drawing]}};
}

export function filmParameters(keys?:string[],spec?:Instruments,angular=false,connected=false){
  if(connected){
    const {$schema:_,...parameters}=z.toJSONSchema(z.strictObject({
      chain:chainSchema(keys,true),paper:sheet.shape.paper
    }),{target:"draft-7"});
    return parameters;
  }
  const film=direction.extend({drawing:layerSchema(keys),paper:sheet.shape.paper});
  const schemaRoot=spec?.kind==="thermometer"?film.extend({instruments:gaugeSchema(spec),subject:body,drawing:layerSchema(keys).optional()}):
    spec?film.extend({instruments:gaugeSchema(spec)}):angular?film.extend({rotation:rotationSchema()}):
    !keys?film.partial({drawing:true}).extend({rig:measuredRig.optional(),chain:chainSchema().optional()
      .describe("Instead of drawing, use for a linear signal path. One link per gap. Each body uses local polygon vertices [x,y].")}):film;
  const {$schema:_,...schema}=z.toJSONSchema(schemaRoot,{target:"draft-7"});
  if(!keys && !spec && !angular)Object.assign(schema,{oneOf:[{required:["drawing"]},{required:["chain"]},{required:["rig"]}]});
  return schema;
}

// An independently typed set of instrument footprints can stand on its
// own when optional scenery is unusable. Positions and colors are still
// authored, and only the controller materializes the well and liquid.
export function instrumentFilm(input:unknown,spec:Instruments){
  const film=z.strictObject({instruments:gaugeSchema(spec),drawing:z.unknown().optional(),subject:body.optional(),
    shots:z.unknown().optional(),readouts:z.unknown().optional(),paper:z.unknown().optional()}).parse(input);
  const {instruments,drawing,subject,...direction}=film;
  if(subject && spec.kind!=="thermometer")throw Error("Unexpected subject");
  if(new Set(instruments.map(v=>v.signal)).size!==spec.keys.length)throw Error("Duplicate instrument");
  const base=instruments.map(({box,color,signal},i)=>{
    const [x,y,w,h]=box;
    const width=spec.kind==="thermometer"?Math.min(40,w):w;
    if(width<14 || h<36 || x+w>480 || y+h>174)throw Error("Instrument outside stage");
    if(instruments.slice(0,i).some(({box:[a,b,c,d]})=>a<x+w && x<a+c && b<y+h && y<b+d))
      throw Error("Overlapping instruments");
    return {id:"gauge"+i,parts:[{kind:spec.kind,signal,color,box:[x+(w-width)/2,y,width,h]}]};
  });
  const component=subject?besideGauge(subject,base[0].parts[0].box,spec.keys[0]):undefined;
  const core={...direction,drawing:component?[component.layer,...base]:base};
  const groups=drawing===undefined?[]:Array.isArray(drawing)?drawing:[drawing];
  return {full:{...direction,drawing:[...groups,...core.drawing]},core,labels:component?[component.label]:undefined};
}

const split=(s:string)=>s.split(/(?:\\[rn]|[\r\n;])/).map(s=>s.trim()).filter(Boolean);

// Decode a short line format into the same typed parts as structured calls.
// No expressions or implicit conversions of empty strings to zero.
function readDrawing(input:unknown){
  const {drawing,details}=sheet.parse(input);
  const number=(s:string)=>/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)?Number(s):NaN;
  const core=split(drawing);
  const backdrop=split(details??"");
  // A rigid body uses one shared displacement. Its author supplies all
  // parts in the local pose at the minimum reading, including line ends.
  let shift:RegExpMatchArray|null=null;
  let groupSize=0;
  const lines=[...backdrop,...core];
  if(lines.length>32)throw Error("Too many shapes");
  const axes:z.infer<typeof motionBinding>[]=[];
  const parts=lines.flatMap((line,i):unknown[]=>{
    if(i>=backdrop.length){
      const start=line.match(/^shift\s+([a-zA-Z]\w*)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)$/);
      if(start){
        if(shift || (!Number(start[2]) && !Number(start[3])))throw Error("Invalid shift group");
        shift=start;
        groupSize=0;
        return [];
      }
      if(line==="end"){
        if(!shift || !groupSize)throw Error("Unmatched end");
        shift=null;
        return [];
      }
    }
    const [primitive,binding,...extra]=line.split("|");
    if(extra.length)throw Error("Multiple motion suffixes");
    // The compact grammar has no expressions. Permit comma-separated
    // fields and case variants of commands, never case-fold IDs or keys.
    const [verb,id,...args]=primitive.trim().split(/\s*,\s*|\s+/);
    const kind=verb.toLowerCase();
    const animated=["level","column","travel","vector","pulse","thermometer"].includes(kind);
    // A hex paint can never be a valid signal name, and vice versa.
    if(animated && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(args.at(-1)??"") &&
      /^[A-Za-z]\w*$/.test(args.at(-2)??"")){
      const k=args.length-2;
      [args[k],args[k+1]]=[args[k+1],args[k]];
    }
    if(shift && i>=backdrop.length && (animated || binding!==undefined || kind==="path"))
      throw Error("Rigid assembly requires unbound geometry");
    if(i<backdrop.length && (binding!==undefined || animated))throw Error("Moving decoration");
    if(animated && binding!==undefined)throw Error("Redundant motion suffix");
    if(kind==="thermometer"){
      // Coordinates describe the complete instrument including the bulb.
      // Its stem stays wide enough to read at the model's minimum scale.
      if(args.length!==6)throw Error("Invalid temperature instrument");
      const [cx,top,width,height]=args.map(number);
      const [color,signal]=args.slice(-2);
      if(width<14 || width>52 || height<width*2)throw Error("Invalid instrument footprint");
      const root=top+height-width/2,stem=width*.46;
      return [
        {kind:"rect",id:id+"-rim",x:cx-stem/2,y:top,width:stem,height:root-top,color:"#cee3eb",radius:stem/2},
        {kind:"rect",id:id+"-well",x:cx-stem*.32,y:top+2,width:stem*.64,height:root-top-2,color:"#19384b",radius:stem*.32},
        {kind:"rect",id,x:cx-stem*.24,y:top+4,width:stem*.48,height:root-top-4,color,
          motion:{channel:"fillUp",signal,low:width/2+2,high:root-top-4}},
        {kind:"circle",id:id+"-base",x:cx,y:root,radius:width/2,color:"#cee3eb"},
        {kind:"circle",id:id+"-bulb",x:cx,y:root,radius:width/2-2,color},
        ...[.2,.4,.6,.8].map((f,j)=>{
          const y=top+f*(height-width);
          return {kind:"line",id:id+"-s"+j,x:cx+stem*.7,y,x2:cx+width*.5,y2:y,color:"#cee3eb",stroke:1};
        })
      ];
    }
    if(kind==="column" || kind==="pulse" || kind==="travel" || kind==="vector"){
      const travel=kind==="travel" || kind==="vector";
      if(args.length!==(travel?7:6))throw Error("Invalid motion fields");
      const [x,y,a,b,r]=args.map(number);
      const [color,signal]=args.slice(-2);
      if(kind==="pulse"){
        if(!(a>0 && b>0))throw Error("Invalid radius");
        return [{kind:"circle",id,x,y,color,radius:a,motion:{channel:"radius",signal,low:a,high:b}}];
      }
      if(kind==="column"){
        // A single bottom-anchored instrument. The author supplies its
        // footprint. The internal track and scale share the same origin.
        if(a<6 || b<16)throw Error("Column too small");
        const inset=Math.min(4,a/4);
        return [
          {kind:"rect",id:id+"-rim",x,y,width:a,height:b,radius:inset,color:"#456078"},
          {kind:"rect",id:id+"-well",x:x+1,y:y+1,width:a-2,height:b-2,radius:inset,color:"#11263E"},
          {kind:"rect",id,x:x+inset,y:y+inset,width:a-2*inset,height:b-2*inset,color,
            motion:{channel:"fillUp",signal,low:3,high:b-2*inset}},
          ...[.25,.5,.75].map((t,j)=>({kind:"line",id:id+"-t"+j,x,y:y+b*t,x2:x+inset,y2:y+b*t,
            color:"#C9DDEE",stroke:1}))
        ];
      }
      if(!(r>0) || (x===a && y===b))throw Error("Invalid travel");
      // One declaration produces coordinated endpoints from a single
      // verified sample, including travel on an oblique guide.
      for(const [axis,low,high] of [["x",x,a],["y",y,b]] as const){
        if(low===high)continue;
        axes.push({id,channel:axis,signal,low,high});
        if(kind==="vector")axes.push({id:id+"-arm",channel:axis==="x"?"x2":"y2",signal,low,high});
      }
      const guide={kind:"line",id:id+"-rail",x,y,x2:a,y2:b,color:"#526B87",stroke:2};
      return [guide,...(kind==="vector"?[{...guide,id:id+"-arm",color,stroke:3}]:[]),
        {kind:"circle",id,x,y,radius:r,color}];
    }
    if(kind==="level"){
      if(args.length!==6 || binding!==undefined)throw Error("Invalid level");
      const [x,y,width,height,color,signal]=args;
      const high=number(height);
      return [{kind:"rect",id,x:number(x),y:number(y),width:number(width),height:high,color,
        motion:{channel:"fillUp",signal,low:Math.min(4,high/4),high}}];
    }
    const part:Record<string,unknown>={kind,id};
    if(kind==="path"){
      const [color,stroke,...path]=args;
      Object.assign(part,{color,stroke:number(stroke),path:path.join(" ")});
    }else{
      const fields=kind==="rect"?["x","y","width","height","color","radius"]:
        kind==="line"?["x","y","x2","y2","color","stroke"]:
        kind==="circle"?["x","y","radius","color"]:[];
      if(args.length>fields.length)throw Error("Extra shape field");
      args.forEach((arg,i)=>{part[fields[i]]=fields[i]==="color"?arg:number(arg);});
    }
    if(shift && i>=backdrop.length){
      groupSize++;
      for(const [channel,delta] of [["x",Number(shift[2])],["y",Number(shift[3])]] as const){
        if(!delta)continue;
        const positions:("x"|"y"|"x2"|"y2")[]=kind==="line"?[channel,channel==="x"?"x2":"y2"]:[channel];
        for(const axis of positions){
          const low=Number(part[axis]);
          axes.push({id,channel:axis,signal:shift[1],low,high:low+delta});
        }
      }
    }
    if(binding!==undefined){
      const [channel,signal,low,high,...companions]=binding.trim().split(/\s+/);
      part.motion={channel,signal,low:number(low),high:number(high),
        ...(companions.length?{companions}:{})};
    }
    return [part];
  });
  if(shift && !groupSize)throw Error("Empty shift group");
  return {parts,axes:z.array(motionBinding).max(12).parse(axes)};
}

const legacy=z.strictObject({art:z.array(z.array(z.union([z.string(),z.number()]))),
  bindings:z.array(motionBinding).optional()});

export function compileParts(input:unknown,projected=false){
  const bindings:z.infer<typeof motionBinding>[]=[];
  if(input && typeof input==="object" && Object.hasOwn(input,"drawing")){
    const {parts,axes}=readDrawing(input);
    input={parts};
    bindings.push(...axes);
  }
  if(!input || typeof input!=="object" || !Object.hasOwn(input,"parts"))return legacy.parse(input);
  const {parts}=design.parse(input);
  const art:NonNullable<Model["art"]>=[];
  const ids=new Set<string>();
  for(const part of parts){
    const {id,kind,color,motion:move,x,y,width,height,radius,x2,y2,path,stroke}=part;
    if(ids.has(id))throw Error("Duplicate shape ID");
    ids.add(id);
    // Never silently ignore a misplaced coordinate or a motion channel.
    const fields={rect:["x","y","width","height","radius"],circle:["x","y","radius"],
      line:["x","y","x2","y2","stroke"],path:["path","stroke"]}[kind];
    if(Object.keys(part).some(k=>!["id","kind","color","motion",...fields].includes(k)))
      throw Error("Unexpected shape field");
    if(kind==="rect" && x!==undefined && y!==undefined && width && height)
      art.push([kind,id,x,y,width,height,color,radius??0]);
    else if(kind==="circle" && x!==undefined && y!==undefined && radius)
      art.push([kind,id,x,y,radius,color]);
    else if(kind==="line" && x!==undefined && y!==undefined && x2!==undefined && y2!==undefined)
      art.push([kind,id,x,y,x2,y2,color,stroke??2]);
    else if(kind==="path" && path)
      art.push([kind,id,path,color,stroke??2]);
    else throw Error("Missing shape field");
    if(move)bindings.push({...move,id});
  }
  if(!bindings.length && !projected)throw Error("Missing motion");
  if(!bindings.length)return {art};
  return {art,bindings};
}

// Only an explicitly separate decorative layer can be omitted. A broken
// primary drawing still fails as a whole. Never remove unknown envelope keys.
export function drawingLayers(input:unknown,links?:Parameters<typeof layerCommands>[1]){
  if(!input || typeof input!=="object" || !Object.hasOwn(input,"drawing"))return;
  // A broken optional layer must not invalidate an independent design.
  // Only normalize complete lists of declaration strings. Reject extra keys.
  const commands=z.union([z.string(),z.array(z.string().min(1)).max(32).transform(lines=>lines.join(";"))]);
  const envelope=z.strictObject({drawing:z.unknown(),details:z.unknown().optional(),
    shots:z.unknown().optional(),readouts:z.unknown().optional(),
    alternate:z.unknown().optional(),paper:z.unknown().optional()}).parse(input);
  const field=(v:unknown,limit:number)=>{
    const parsed=commands.safeParse(v);
    return parsed.success && parsed.data.length<=limit?parsed.data:undefined;
  };
  let source=envelope.drawing;
  if(typeof source==="string" && source.trimStart().startsWith("[")){
    try{source=drawingArguments(source);}catch{source=undefined;}
  }
  const authored=Array.isArray(source) && source.some(x=>typeof x==="object");
  let drawing=field(source,8192)??"";
  let issue;
  let projection;
  if(authored){
    try{
      projection=layerCommands(source,links);
      drawing=projection.drawing;
    }
    catch(error){
      const path=error instanceof z.ZodError?error.issues[0].path:[];
      issue=path.includes("box")?"box":path.includes("color")?"paint":
        path.includes("id")?"identity":path.includes("kind")?"primitive":
        error instanceof z.ZodError?"schema":"fields";
      drawing="";
    }
  }
  const details=field(envelope.details,4096);
  const alternate=reserveDrawing(envelope.alternate)??field(envelope.alternate,2048);
  const paper=sheet.shape.paper.safeParse(envelope.paper).data;
  const scenery=split(details??"");
  return {primary:{drawing},paper,authored,issue,projection,source,
    direction:{shots:direction.shape.shots.safeParse(envelope.shots).data,
      readouts:direction.shape.readouts.safeParse(envelope.readouts).data},
    invalidDetails:envelope.details!=null && details===undefined,
    full:details?.trim()?{drawing,details}:undefined,
    reference:scenery.length>1?{drawing,details:scenery[0]}:undefined,
    alternate:alternate?{drawing:alternate}:undefined};
}

// Permit a small rigid translation of a complete mechanism. Never clamp a
// reading, resize a part or infer the target of a motion. Paths, arbitrary
// expressions and companion offsets require a different bounds proof.
export function fitDrawing(art:NonNullable<Model["art"]>,bindings:z.infer<typeof motionBinding>[],centerAlternate=false,
  effects:ReturnType<typeof layerCommands>["effects"]=[]){
  const bounds=[{min:Infinity,max:-Infinity},{min:Infinity,max:-Infinity}];
  const include=(axis:number,a:number,b:number)=>{
    bounds[axis].min=Math.min(bounds[axis].min,a);
    bounds[axis].max=Math.max(bounds[axis].max,b);
  };
  if(bindings.some(b=>b.companions))return;
  for(const [kind,id,x,y,w,h,,stroke] of art){
    if(typeof x!=="number" || typeof y!=="number" || typeof w!=="number")return;
    const parent=effects.find(e=>id===e.tag || String(id).startsWith(e.tag+"-"));
    // Take the union of the child's entire motion at both ends of the
    // parent translation. This also bounds independently driven children.
    const cover=(axis:number,a:number,b:number)=>{
      const delta=(axis?parent?.dy:parent?.dx)??0;
      include(axis,a+Math.min(0,delta),b+Math.max(0,delta));
    };
    const moves=bindings.filter(b=>b.id===id);
    const limits=(channel:string,base:number)=>{
      const b=moves.find(m=>m.channel===channel);
      return b?[Math.min(b.low,b.high),Math.max(b.low,b.high)]:[base,base];
    };
    const [x0,x1]=limits("x",x),[y0,y1]=limits("y",y);
    if(kind==="circle"){
      const radius=limits("radius",w)[1];
      cover(0,x0-radius,x1+radius);
      cover(1,y0-radius,y1+radius);
    }else if(kind==="rect" && typeof h==="number"){
      if(limits("fillUp",h)[1]>h)return;
      cover(0,x0,x1+limits("width",w)[1]);
      cover(1,y0,y1+limits("height",h)[1]);
    }else if(kind==="line" && typeof h==="number" && typeof stroke==="number"){
      const [u0,u1]=limits("x2",w),[v0,v1]=limits("y2",h);
      cover(0,Math.min(x0,u0)-stroke/2,Math.max(x1,u1)+stroke/2);
      cover(1,Math.min(y0,v0)-stroke/2,Math.max(y1,v1)+stroke/2);
    }else return;
  }
  let [dx,dy]=bounds.map(({min,max},i)=>{
    const limit=i?174:480;
    if(max-min>limit)return NaN;
    return min<0?-min:max>limit?limit-max:0;
  });
  if(!(Math.max(Math.abs(dx),Math.abs(dy))<=24))return;
  if(centerAlternate){
    // Only an already valid, isolated alternate can move away from an
    // empty margin. Use the union over time, never chase individual cues.
    if(dx || dy || (bounds[0].max>210 && bounds[0].min<270))return;
    dx=Math.round(240-(bounds[0].min+bounds[0].max)/2);
  }
  if(!dx && !dy)return;
  const moved=art.map(row=>{
    const copy=row.slice();
    for(const k of row[0]==="line"?[2,3,4,5]:[2,3])copy[k]=Number(row[k])+(k%2?dy:dx);
    return copy;
  });
  const shifted=bindings.map(b=>{
    const delta=["x","x2"].includes(b.channel)?dx:["y","y2"].includes(b.channel)?dy:0;
    return {...b,low:b.low+delta,high:b.high+delta};
  });
  return shifted.length?{art:moved,bindings:shifted}:{art:moved};
}
