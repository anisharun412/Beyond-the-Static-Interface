import {z} from "zod";
import {StoryError} from "./story-critique.ts";
import type {Part,Shot} from "./storyboard.ts";

const text=(n:number)=>z.string().trim().min(1).max(n).regex(/^[^\r\n<>{}]+$/);
const color=z.string().regex(/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i);
const material=z.strictObject({label:text(28),color});
const study=z.strictObject({
  title:text(80),paper:color,mount:color,finish:z.enum(["alloy","section","flat","luminous"]),
  support:z.enum(["left","right","ends"]),
  layers:z.array(material.extend({thickness:z.number().min(2).max(6)})).min(1).max(3),
  surroundings:z.array(material.extend({path:text(220).regex(/^[MLHVQCZ\d.,\s+-]+$/i)})).max(4),
  opposingPlate:material.nullish(),
  direction:z.enum(["down","up"]),travel:z.number().min(6).max(16),
  overview:text(185),rest:text(185),loaded:text(185),release:text(185).nullish()
});

export function layerQuestion(q:string){
  return /\b(?:strip|beam|diaphragm|membrane|cantilever|laminate|leaf spring|bender)\b/i.test(q) &&
    /\b(?:bimetal\w*|bend\w*|flex\w*|deflect\w*|bows?|bowing)\b/i.test(q) &&
    !/\b(?:exploded|profile view|side view|end view|aperture|iris|shutter|vibrat\w*|rotat\w*|light beam|laser|electron beam|refract\w*|loudspeaker)\b/i.test(q);
}

export function layerBrief(q:string){
  return [
    "Use direct_mechanism once. Design an original sectional illustration. The compiler animates all flexible layers together from rest to load, then back if release is supplied.",
    "List only the flexible layers top to bottom. Use contrasting colors. Each thickness is 2 to 6. Support left or right fixes one end, ends fixes both. Travel is 6 to 16. The host draws these layers at x20..80 centered at y42 and adds the mounts at x10..20 or x80..90.",
    "Draw 1 to 4 distinctive stationary surroundings behind them as absolute M L H V Q C Z paths in a 100 by 100 world. Use y5..25 and y77..95 for context. No duplicate layers, mounts or arrows. Choose a contrasting palette. Set opposingPlate only for a stationary facing plate. The host places it on the travel side with clearance.",
    "Write a concrete overview. In rest describe the starting geometry. In loaded explain why the bend occurs and its visible result. In release describe unloading. No measurements, directions to the camera or tool settings.",
    /bimetal|thermal expansion/i.test(q)?"For heating a bonded pair use two layers and a single fixed end. The greater expansion layer goes on the outside of the bend (on top for downward bending). Return to rest on cooling.":"",
    /pressure sensor|electrode/i.test(q)?"For a clamped pressure diaphragm use ends. Include the fixed electrode as opposingPlate below the diaphragm, direction down. Keep the gap open.":""
  ].join(" ");
}

export function layerTool(){
  const {$schema:_,...parameters}=z.toJSONSchema(study,{target:"draft-7"});
  return {type:"function",function:{name:"direct_mechanism",parameters,
    description:"Illustrate a flexible assembly with a shared, mechanically constrained bend."}};
}

export function layerStory(input:unknown,q:string){
  const p=study.parse(input);
  const pair=/\bbimetal\w*|bonded (?:layers|metals)/i.test(q);
  if(pair && p.layers.length<2)throw new StoryError("Give each bonded material its own layer.");
  if(/\b(?:electrode|capacitive pressure sensor)\b/i.test(q) && !p.opposingPlate)
    throw new StoryError("Name the stationary electrode as opposingPlate.");
  if(/\b(?:cooling|straighten\w*|return\w*|unload\w*)\b/i.test(q) && !p.release)
    throw new StoryError("Include release to show the return to rest.");
  const down=p.direction==="down";
  if((down?/\b(?:bends?|bows?|flexes) up(?:ward[s]?)?\b/i:/\b(?:bends?|bows?|flexes) down(?:ward[s]?)?\b/i).test(p.loaded))
    throw new StoryError("Match the direction of the bend to the loaded caption.");
  const parts:Part[]=p.surroundings.map((m,i)=>({...m,id:"detail"+i,role:"body"}));
  const thickness=p.layers.reduce((sum,l)=>sum+l.thickness,0);
  const top=42-thickness/2,bottom=top+thickness;
  const bend=(down?1:-1)*p.travel;
  if(p.opposingPlate){
    const y=down?bottom+bend+5:top+bend-10;
    parts.push({...p.opposingPlate,id:"plate",role:"body",
      path:"M21 "+y+"H79V"+(y+5)+"H21Z"});
  }
  const mounts:string[]=[];
  if(p.support!=="right")mounts.push("M10 31L14 27H20V57H14L10 53ZM13 34H17V38H13ZM13 46H17V50H13Z");
  if(p.support!=="left")mounts.push("M90 31L86 27H80V57H86L90 53ZM83 34H87V38H83ZM83 46H87V50H83Z");
  parts.push({id:"anchor",role:"body",label:p.support==="ends"?"Fixed supports":"Fixed support",
    color:p.mount,path:mounts.join("")});
  const ids=p.layers.map((_,i)=>"layer"+i);
  let y=top;
  for(const [i,l] of p.layers.entries()){
    const start=y;y+=l.thickness;
    parts.push({id:ids[i],role:"body",label:l.label,color:l.color,path:"M20 "+start+"H80V"+y+"H20Z"});
  }
  const together=ids.slice(1),focus=ids[0];
  const shots:Shot[]=[
    {view:"wide",focus:"anchor",caption:p.overview},
    {view:"section",focus:ids.at(-1)!,caption:p.rest},
    {view:"close",focus,bend,support:p.support,together,caption:p.loaded}
  ];
  if(p.release)shots.push({view:"section",focus,bend:0,support:p.support,together,caption:p.release});
  return {parts,shots,title:p.title,paper:p.paper,finish:p.finish,square:false};
}
