import type {createCatalog} from "@ls/catalog";
import type {SceneItem} from "@ls/presentation";

const actors=[
  ["s","Series supply"],["p","Parallel supply"],["a","Series A"],
  ["b","Series B"],["c","Parallel A"],["d","Parallel B"]
].map(([id,label],i)=>({id,label,parts:i<2?["plate","wave"]:["filament","rays"]}));
const visible=actors.map(a=>a.id);
const routes=[["s","a"],["a","b"],["p","c"],["p","d"]].map(([from,to])=>({from,to,group:1}));
const states=(values:string[])=>values.map((value,i)=>({
  id:visible[i+2],value,activity:value==="Lit"?"active":value==="Open"?"blocked":"idle"
}));

// This is a qualitative path diagram. Arrows indicate an active path.
export const circuit={title:"One bulb fails in each circuit",structure:"network",actors,cues:[
  {caption:"Series bulbs share one path. Parallel bulbs have separate paths.",
    visible,routes,states:states(["Lit","Lit","Lit","Lit"])},
  {caption:"Bulb A fails open in both circuits. Only the intact parallel branch still has a conducting path.",
    visible,routes:[routes[3]],states:states(["Open","Off","Open","Lit"])}
]};

export function circuitSample(catalog:Awaited<ReturnType<typeof createCatalog>>):SceneItem[] {
  const content=catalog.performanceRef && catalog.resolve(catalog.performanceRef,circuit);
  if(!content)throw Error("Invalid circuit sample");
  return [{...content,id:"example-circuit",source:"Sample",intentQ:800,intentAtMs:0}];
}
