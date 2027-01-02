import {z} from "zod";
import {StoryError} from "./story-critique.ts";
import type {Part,Shot} from "./storyboard.ts";
import {silhouetteInk} from "./visual-critic.ts";
import {parsePath} from "./local-path.ts";

const text=(n:number)=>z.string().trim().min(1).max(n).regex(/^[^\r\n<>{}]+$/);
const color=z.string().regex(/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i);
const material=z.strictObject({label:text(38),color});
const sensorStudy=(q:string)=>/\bcapacitive pressure sensors?\b/i.test(q);
const inlet=z.strictObject({color,bore:z.number().min(6).max(20),lip:z.enum(["flared","stepped","rounded"])});
const study=z.strictObject({
  title:text(80),paper:color,mount:color,finish:z.enum(["alloy","section","flat","luminous"]),
  support:z.enum(["left","right","ends"]),
  layers:z.array(material.extend({thickness:z.number().min(2).max(6)})).min(1).max(3),
  surroundings:z.array(material.extend({path:text(220).regex(/^[MLHVQCZ\d.,\s+-]+$/i)})).max(4).nullish(),
  opposingPlate:material.nullish(),
  direction:z.enum(["down","up"]),travel:z.number().min(6).max(16),
  overview:text(220),rest:text(220),loaded:text(220),release:text(220).nullish(),
  consequence:text(165).nullish(),inlet:inlet.nullish()
});

export function layerQuestion(q:string){
  return (sensorStudy(q) || /\b(?:strip|beam|diaphragm|membrane|cantilever|laminate|leaf spring|bender)\b/i.test(q) &&
    /\b(?:bimetal\w*|bend\w*|flex\w*|deflect\w*|bows?|bowing)\b/i.test(q)) &&
    !/\b(?:exploded|profile view|side view|end view|aperture|iris|shutter|vibrat\w*|rotat\w*|light beam|laser|electron beam|refract\w*|loudspeaker)\b/i.test(q);
}

export function layerBrief(q:string){
  return [
    "Use direct_mechanism once. Design an original sectional illustration. The compiler animates all flexible layers together from rest to load, then back if release is supplied.",
    "List only the flexible layers top to bottom. Use contrasting colors. Each thickness is 2 to 6. Support left or right fixes one end, ends fixes both. Travel is 6 to 16. The host draws these layers at x20..80 centered at y42 and adds the mounts at x10..20 or x80..90.",
    sensorStudy(q)?"Design the pressure inlet with a distinct lip, contrasting color and bore width. The host cuts an open passage from this inlet and mounts the counterface. Choose one flexible electrode, support ends, direction down. Name the lower electrode in opposingPlate. Avoid proportionality claims.":
      "Draw functional context with absolute M L H V Q C Z paths in a 100 by 100 world. Anchor details to a mount or housing. Prefer a stepped silhouette with a recess or curved edge. Omit floating bars, duplicate layers, mounts and arrows. Set opposingPlate only for a stationary facing plate.",
    "Use short labels (one to three words). Use one short sentence under 140 characters per cue. In overview identify the cause. In rest name the reference geometry. In loaded describe the physical change. Use consequence to explain its significance in a tight inspection of the gap or free tip with the load held. In release describe recovery. No measurements, camera directions or tool settings.",
    /bimetal|thermal expansion/i.test(q)?"For heating a bonded pair use two layers and a single fixed end. The greater expansion layer goes on the outside of the bend (on top for downward bending). Return to rest on cooling.":"",
    /cooling|straighten|unload|return/i.test(q)?"Include release.":""
  ].join(" ");
}

export function layerTool(q=""){
  const schema=sensorStudy(q)?study.omit({surroundings:true}).extend({
    support:z.literal("ends"),direction:z.literal("down"),opposingPlate:material,inlet
  }):study.omit({inlet:true});
  const {$schema:_,...parameters}=z.toJSONSchema(schema,{target:"draft-7"});
  return {type:"function",function:{name:"direct_mechanism",parameters,
    description:"Illustrate a flexible assembly with a shared, mechanically constrained bend."}};
}

// Two continuous walls with a clear channel. The same profile is reflected
// about the axis, including the flange, shoulder and mounting recesses.
function port(p:z.infer<typeof inlet>):Part{
  const r=50-p.bore/2;
  const wall=(right:boolean)=>{
    const x=(u:number)=>right?100-u:u;
    const lip=p.lip==="flared"?"L"+x(r-9)+" 3L"+x(r-6)+" 12":
      p.lip==="rounded"?"Q"+x(r-12)+" 3 "+x(r-6)+" 12":
      "H"+x(r-10)+"V8H"+x(r-6)+"V12";
    return "M"+x(r)+" 3"+lip+"V15Q"+x(r-6)+" 19 "+x(r-11)+" 19H"+x(14)+
      "L"+x(10)+" 23V27H"+x(20)+"V24H"+x(r-3)+"L"+x(r)+" 21Z"+
      "M"+x(15)+" 21H"+x(19)+"V23H"+x(15)+"Z";
  };
  return {id:"inlet",role:"body",label:"Open pressure port",color:p.color,path:wall(false)+wall(true)};
}

// Repair harmless transport variations before asking for another full plan.
// No conversion of prose, booleans, expressions, or invalid geometry.
function decode(input:unknown){
  const raw=z.record(z.string(),z.unknown()).parse(input);
  const number=(n:unknown)=>typeof n==="string" && /^\d{1,2}(?:\.\d{1,3})?$/.test(n)?Number(n):n;
  const ink=(v:unknown)=>typeof v==="string" && /^(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(v)?"#"+v:v;
  const item=(value:unknown)=>{
    if(!value || typeof value!=="object" || Array.isArray(value))return value;
    const o={...value} as Record<string,unknown>;
    o.color=ink(o.color);
    if("thickness" in o)o.thickness=number(o.thickness);
    if("bore" in o)o.bore=number(o.bore);
    return o;
  };
  return study.parse({...raw,paper:ink(raw.paper),mount:ink(raw.mount),travel:number(raw.travel),
    layers:Array.isArray(raw.layers)?raw.layers.map(item):raw.layers,
    surroundings:Array.isArray(raw.surroundings)?raw.surroundings.map(item):raw.surroundings,
    opposingPlate:item(raw.opposingPlate),inlet:item(raw.inlet)});
}

export function layerStory(input:unknown,q:string){
  const p=decode(input);
  const pair=/\bbimetal\w*|bonded (?:layers|metals)/i.test(q);
  if(pair && p.layers.length<2)throw new StoryError("Give each bonded material its own layer.");
  if((sensorStudy(q) || /\belectrode\b/i.test(q)) && !p.opposingPlate)
    throw new StoryError("Name the stationary electrode as opposingPlate.");
  if(/\b(?:cooling|straighten\w*|return\w*|unload\w*)\b/i.test(q) && !p.release)
    throw new StoryError("Include release to show the return to rest.");
  const down=p.direction==="down";
  if((down?/\b(?:bends?|bows?|flexes) up(?:ward[s]?)?\b/i:/\b(?:bends?|bows?|flexes) down(?:ward[s]?)?\b/i).test(p.loaded))
    throw new StoryError("Match the direction of the bend to the loaded caption.");
  const sensor=sensorStudy(q);
  if(sensor && (p.support!=="ends" || !down))
    throw new StoryError("Keep both diaphragm edges supported above the lower electrode. Use ends and down.");
  if(sensor && [p.overview,p.rest,p.loaded,p.consequence,p.release].some(c=>c && /\b(?:proportional(?:ly)?|linear(?:ly)?|doubles?|halves?)\b/i.test(c)))
    throw new StoryError("Explain that capacitance increases as the gap narrows without stating a rate or ratio.");
  const parts:Part[]=sensor?[port(p.inlet??{color:p.mount,bore:12,lip:"stepped"})]:
    (p.surroundings??[]).flatMap((m,i)=>{
      // A detached background strip cannot convey the support geometry.
      const commands=parsePath(m.path,false,true);
      if(commands.length===5 && commands.map(c=>c.verb).join("")==="MLLLZ"){
        const xs=commands.slice(0,4).map(c=>c.values[0]),ys=commands.slice(0,4).map(c=>c.values[1]);
        if(new Set(xs).size===2 && new Set(ys).size===2 && (Math.max(...ys)<27 || Math.min(...ys)>57) &&
          Math.max(...xs)-Math.min(...xs)>5*(Math.max(...ys)-Math.min(...ys)))return [];
      }
      return [{...m,id:"detail"+i,role:"body" as const}];
    });
  const thickness=p.layers.reduce((sum,l)=>sum+l.thickness,0);
  const top=42-thickness/2,bottom=top+thickness;
  const bend=(down?1:-1)*p.travel;
  if(p.opposingPlate){
    const y=down?bottom+bend+5:top+bend-10;
    if(sensor){
      // Seat the stationary electrode on an insulating base between the
      // uprights. Its center stays exposed throughout the displacement.
      parts.push({id:"substrate",role:"body",label:"Electrode substrate",color:p.mount,
        path:"M13 54H19V"+(y+5)+"H81V54H87V"+(y+9)+"L83 "+(y+13)+"H17L13 "+(y+9)+"Z"});
    }
    parts.push({...p.opposingPlate,id:"plate",role:"body",
      path:"M21 "+y+"H79V"+(y+5)+"H21Z"});
  }
  const mounts:string[]=[];
  if(p.support!=="right")mounts.push("M10 31L14 27H20V57H14L10 53ZM13 34H17V38H13ZM13 46H17V50H13Z");
  if(p.support!=="left")mounts.push("M90 31L86 27H80V57H86L90 53ZM83 34H87V38H83ZM83 46H87V50H83Z");
  parts.push({id:"anchor",role:"body",label:p.support==="ends"?"Fixed supports":"Fixed support",
    color:p.mount,path:mounts.join("")});
  const ids=p.layers.map((_,i)=>"layer"+i);
  let prior="";
  let y=top;
  for(const [i,l] of p.layers.entries()){
    const start=y;y+=l.thickness;
    let ink=silhouetteInk(l.color,p.paper);
    // Recover a lost seam by separating near-identical neighboring fills.
    const rgb=(s:string)=>s.slice(1).match(s.length===4?/./g:/../g)!.map(v=>parseInt(v.length===1?v+v:v,16));
    if(prior && rgb(ink).every((v,k)=>Math.abs(v-rgb(prior)[k])<38)){
      const options=["#0c2340","#c86325","#ffe59d","#26bbd4"].map(c=>silhouetteInk(c,p.paper));
      const distance=(c:string)=>Math.hypot(...rgb(c).map((v,k)=>v-rgb(prior)[k]));
      ink=options.sort((a,b)=>distance(b)-distance(a))[0];
    }
    prior=ink;
    parts.push({id:ids[i],role:"body",label:l.label,color:ink,path:"M20 "+start+"H80V"+y+"H20Z"});
  }
  const together=ids.slice(1),focus=ids[0];
  const shots:Shot[]=[
    {view:"wide",focus:sensor?"inlet":"anchor",caption:p.overview},
    {view:sensor || /\b(?:cross[ -]section|cutaway)\b/i.test(q)?"section":"close",focus:sensor?"plate":ids.at(-1)!,caption:p.rest,
      inspect:sensor?undefined:p.support==="ends"?"center":p.support},
    {view:"close",focus,bend,support:p.support,together,caption:p.loaded}
  ];
  if(p.consequence)shots.push({view:"close",focus:sensor?"plate":focus,caption:p.consequence,
    inspect:p.support==="ends"?"center":p.support==="left"?"right":"left"});
  if(p.release)shots.push({view:"wide",focus,bend:0,support:p.support,together,caption:p.release});
  return {parts,shots,title:p.title,paper:p.paper,finish:p.finish,square:false};
}
