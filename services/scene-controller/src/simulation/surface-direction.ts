import {z} from "zod";
import {round} from "./art.ts";
import {subjectOf} from "./paint-review.ts";

type Subject=NonNullable<ReturnType<typeof subjectOf>>;
function contract(subject:Subject){
  return z.strictObject({drawing:z.strictObject({
    finish:z.enum(["steel","graphite","bronze","ceramic"]),
    feature:subject==="rotor"?z.enum(["curved slots","straight slots","drilled"]):z.enum(["faceted","dome","panel"]),
    color:z.string().regex(/^#[a-fA-F0-9]{6}$/),
    repeats:z.number().int().min(4).max(9),
    inclination:z.number().int().min(-35).max(35),
    focus:z.enum(["left","right","center"])
  })});
}
export function surfaceParameters(subject:Subject){
  const {$schema:_,...schema}=z.toJSONSchema(contract(subject),{target:"draft-7"});
  return schema;
}

export function surfaceBrief(subject:Subject){
  return "Direct a distinctive silhouette for a "+(subject==="rotor"?
    "machined disc. Choose vent pattern, number of vents, sweep in degrees and a bright thermal accent.":
    "light source. Choose lens profile, number of rays, beam angle in degrees and a bright emitted color.")+
    " Choose finish and which side to push in on. Call simulate_model once with drawing only. The host binds brightness to verified readings. No calculations or prose.";
}

// Geometry here is expanded into ordinary validated, selectable layers.
// Finish, profile, feature rhythm, lighting and camera remain director choices.
export function surfaceFilm(input:unknown,subject:Subject,key:string,cues:number){
  const {drawing:d}=contract(subject).parse(input);
  const [rim,body,edge]={
    steel:["#b1cedb","#516e83","#e2f5ff"],graphite:["#66879c","#2e4359","#adcadb"],
    bronze:["#e3ae71","#804d38","#ffe4ba"],ceramic:["#d2d8dc","#899ba7","#ffffff"]
  }[d.finish];
  const dark="#101c2a",ink="#071321";
  const color=Math.max(...d.color.slice(1).match(/../g)!.map(v=>parseInt(v,16)))<128?
    (subject==="rotor"?"#ff8245":"#62ffcf"):d.color;
  const shade=(k:number)=>"#"+color.slice(1).replace(/../g,v=>Math.round(parseInt(v,16)*k).toString(16).padStart(2,"0"));
  const disc=(r:number,color:string,lit=false,x=240,y=87)=>({kind:"disc",box:[x-r,y-r,2*r,2*r],color,...lit && {signal:key}});
  const line=(box:number[],color:string,size:number,lit=false)=>({kind:"line",box,color,size,...lit && {signal:key}});
  const path=(path:string,color:string,size=0,lit=false)=>({kind:"path",path,color,size,...lit && {signal:key}});
  const polar=(r:number,degrees:number)=>{
    const a=degrees*Math.PI/180;
    return [round(240+r*Math.cos(a)),round(87+r*Math.sin(a))];
  };
  const repeat=<T>(make:(i:number)=>T)=>Array.from({length:d.repeats},(_,i)=>make(i));
  const sweep=d.inclination;
  const drawing=subject==="rotor"?[
    {id:"rim",parts:[disc(79,body),disc(77,rim),disc(75,dark),disc(73,color,true),disc(69,shade(.74),true)]},
    {id:"vents",parts:repeat(i=>{
      const a=i*360/d.repeats;
      if(d.feature==="drilled"){
        const [x,y]=polar(58,a+sweep);
        return disc(4,ink,false,x,y);
      }
      const start=polar(47,a).join(" "),end=polar(67,a+sweep*.55).join(" ");
      return path("M"+start+(d.feature==="curved slots"?"Q"+polar(61,a).join(" ")+" ":"L")+end,ink,4);
    })},
    {id:"mount",parts:[disc(44,dark),disc(42,rim),disc(40,body),disc(37,rim),
      {kind:"dots",color:dark,box:[212,59,56,56],size:4,count:5},disc(19,body),disc(17,edge),disc(15,ink)]},
    {id:"left",parts:[path("M168 82Q171 38 213 20",edge,1.5)]},
    {id:"right",parts:[path("M312 92Q309 136 267 154",color,2,true)]}
  ]:[
    {id:"socket",parts:[line([210,127,189,162],rim,5),line([270,127,291,162],rim,5),
      {kind:"rect",box:[181,47,118,90],size:14,color:body},
      {kind:"rect",box:[185,51,110,80],size:10,color:rim},
      disc(55,dark),disc(51,shade(.4),true)]},
    {id:"beams",parts:repeat(i=>{
      const a=180+180*(i+.5)/d.repeats+sweep*.35;
      const end=polar(81,a);
      return line([...polar(61,a),...end],color,2.5,true);
    })},
    {id:"lens",parts:[disc(47,shade(.68),true),
      d.feature==="faceted"?path("M240 43L271 56L284 87L271 118L240 131L209 118L196 87L209 56Z",color,0,true):
      d.feature==="panel"?{kind:"rect",box:[205,61,70,52],size:7,color,signal:key}:disc(40,color,true),
      disc(20,"#fbffea",true),disc(11,edge,true,233,78)]},
    {id:"left",parts:[path("M202 80Q207 57 231 52",edge,3,true)]},
    {id:"right",parts:[path("M278 94Q273 117 249 122",shade(.65),3,true)]}
  ];
  const shots=Array.from({length:Math.min(8,cues)},(_,i)=>i===0 || i===cues-1?"wide":
    i===1 && d.focus!=="center"?d.focus:subject==="rotor"?"vents":"lens");
  return {drawing,shots};
}
