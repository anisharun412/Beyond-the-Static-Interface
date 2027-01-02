import {z} from "zod";
import {isGroup,parseComposition,partText,resolveCinema,resolvePerformance,
  type Studio,type Performance,type Cinema,type Composition} from "@ls/catalog";
import {compileCue,sampleCue} from "@ls/choreography";
import {sampledPart,editSelected} from "./semantic-edit.ts";
import {routeCaption} from "./route-plan.ts";

type Node={studio?:Studio;performance?:Performance;cinema?:Cinema;composition?:Composition};
type Scope={regionId?:string;studioSample?:unknown;cueProgress?:number};
type Edge={kind:string;from:string;to:string;group?:number;label?:string};
const id=z.string().regex(/^[A-Za-z][\w-]{0,23}$/);
const routeFields={to:id.optional(),group:z.int().min(1).max(12).optional()};
const actorEdit=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("reverseRoute"),...routeFields}),
  z.strictObject({action:z.literal("redirect"),...routeFields,target:id}),
  z.strictObject({action:z.literal("focus")})
]);
const layoutEdit=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("mount"),parent:id.nullable()}),
  z.strictObject({action:z.literal("after"),predecessor:id.nullable()})
]);

function layout(scene:Composition,scope:Scope){
  const m=/^view-(0|[1-9]\d*)-(.+)$/.exec(scope.regionId??"");
  if(!m || +m[1]>=(scene.views?.length??1))return;
  const index=+m[1],selected=m[2],part=scene.parts.find(p=>p.id===selected);
  if(!part || isGroup(part))return;
  const edges:Edge[]=[];
  const parts=scene.parts.map(p=>{
    if(p.parent)edges.push({kind:"mountedOn",from:p.id,to:p.parent});
    if(p.after)edges.push({kind:"after",from:p.id,to:p.after});
    return {id:p.id,role:p.kind,label:partText(p,index)};
  });
  return {state:{index,part:selected,text:partText(part,index),view:scene.views?.[index]},
    graph:{format:"composition",selected,parts,edges,actions:["mount","after"]}};
}

// Use the renderer's resolved rows (including inherited cinema layout) and
// route scheduler. An actor id can contain hyphens and recur in many cues.
function actors(node:Node,scope:Scope){
  const stage=node.cinema?resolveCinema(node.cinema):resolvePerformance(node.performance);
  const m=/^cue-(0|[1-9]\d*)-(.+)$/.exec(scope.regionId??"");
  if(!stage || !m)return;
  const index=+m[1],selected=m[2],cue=stage.cues[index];
  if(!cue || selected==="-" || !cue.rows.flat().includes(selected))return;
  const progress=scope.cueProgress;
  if(progress!==undefined && !(Number.isFinite(progress) && progress>=0 && progress<=1))return;
  const transfers=progress===undefined?undefined:sampleCue(compileCue(cue),progress,false).transfers;
  const parts=stage.actors.filter(a=>cue.rows.flat().includes(a.id)).map(({id,label})=>({id,label}));
  const edges=(cue.routes??[]).map(({from,to,label,group},i)=>({
    kind:"transfer",from,to,label,group,progress:transfers?.[i]
  }));
  const actions=cue.focus===selected?[]:["focus"];
  if(edges.some(r=>r.from===selected))actions.push("reverseRoute","redirect");
  return {state:{index,part:selected,progress,transfers,states:cue.states},
    graph:{format:node.cinema?"cinema":"performance",selected,parts,edges,actions,
      caption:cue.caption,focus:cue.focus,camera:cue.camera,structure:cue.structure}};
}

export function relationships(node:Node,scope:Scope){
  if(node.composition)return layout(node.composition,scope);
  if(!node.studio)return actors(node,scope);
  const state=sampledPart(node.studio,scope);
  if(!state)return;
  const semantic=node.studio.semantic;
  if(!semantic || !state.part)return {state,graph:undefined};
  const {parts,shots,coupling}=semantic.plan;
  const selected=state.part,shot=shots[state.index],edges:Edge[]=[],actions:string[]=[];
  const part=parts.find(p=>p.id===selected)!;
  for(const p of parts){
    if(p.mountedOn)edges.push({kind:"mountedOn",from:p.id,to:p.mountedOn});
    if(p.surfaceOf)edges.push({kind:"surfaceOf",from:p.id,to:p.surfaceOf});
  }
  for(const key of ["meet","frameWith","stopBefore","reveal","backing"] as const){
    const to=shot[key];
    if(to)edges.push({kind:key,from:shot.focus,to});
  }
  for(const to of shot.together??[])edges.push({kind:"together",from:shot.focus,to});
  if(shot.sweep)edges.push({kind:"slidesAlong",from:shot.focus,to:shot.sweep.rail});
  if(coupling){
    let fixed=coupling.fixed;
    for(const span of [coupling,coupling.second]){
      if(!span)continue;
      edges.push({kind:"fixedTo",from:span.material,to:fixed},{kind:"drives",from:span.material,to:span.moving});
      if(span.material===selected)actions.push("response");
      fixed=span.moving;
    }
  }
  if(!semantic.wiring && !part.surfaceOf)actions.push("mount");
  if(shot.focus===selected)actions.push("frameWith");
  if(state.slider && ["rail","wiper","handle","pins"].includes(selected))actions.push("swapEnds","slide","setHighEnd");
  return {state,graph:{format:"studio",mode:semantic.mode,selected,actions,edges,
    parts:parts.map(({id,label,role})=>({id,label,role})),coupling,shot,wiring:semantic.wiring}};
}

export function editRelationship(node:Node,scope:Scope,change:unknown,question:string){
  if(node.studio){
    const {scene,summary}=editSelected(node.studio,scope,change,question);
    return {content:{type:"spawn_studio",...scene},summary};
  }
  if(node.composition){
    const parsed=parseComposition(node.composition);
    const scene=parsed.data;
    const hit=scene && layout(scene,scope);
    if(!scene || !hit)throw Error("Select a visible composition part.");
    const patch=layoutEdit.parse(change);
    const part=scene.parts.find(p=>p.id===hit.graph.selected)!;
    const key=patch.action==="mount"?"parent":"after";
    const target=patch.action==="mount"?patch.parent:patch.predecessor;
    if((part[key]??null)===target)throw Error("Choose a different relationship.");
    if(target)part[key]=target;
    else delete part[key];
    const checked=parseComposition(scene);
    if(!checked.data)throw Error("Invalid layout. "+checked.error);
    return {content:{type:"spawn_composition",...checked.data},
      summary:"Updated "+key+" for "+part.id+" across all views."};
  }
  const hit=actors(node,scope),scene=structuredClone(node.cinema??node.performance);
  if(!hit || !scene)throw Error("Select a visible actor in the current cue.");
  const patch=actorEdit.parse(change);
  if(/\b(?:reverse|flip)\b.{0,48}\b(?:route|transfer|arrow|handoff|direction)\b/i.test(question) &&
      patch.action!=="reverseRoute")throw Error("Reverse the selected outgoing route without changing focus.");
  const {selected,format,actions}=hit.graph;
  if(!actions.includes(patch.action))throw Error("Choose a supported change for the selected actor.");
  const cue=scene.cues[hit.state.index];
  const labels=new Map(scene.actors.map(a=>[a.id,a.label]));
  let summary="Focused on "+labels.get(selected)+".";
  if(patch.action==="focus")cue.focus=selected;
  else{
    const matches=cue.routes?.filter(r=>r.from===selected && (!patch.to || patch.to===r.to) &&
      (patch.group===undefined || patch.group===r.group));
    if(matches?.length!==1)throw Error("Identify one outgoing route by its current to and group.");
    const r=matches[0];
    if(patch.action==="reverseRoute")[r.from,r.to]=[r.to,r.from];
    else{
      if(patch.target===r.to)throw Error("Choose a different destination.");
      r.to=patch.target;
    }
    if(!(node.cinema?resolveCinema(scene):resolvePerformance(scene)))
      throw Error("Use distinct visible endpoints and avoid duplicate routes in the group.");
    // Rebuild directional narration from the saved edges. A free-text caption
    // can still describe the previous route after an otherwise valid edit.
    cue.caption=cue.routes!.map(r=>routeCaption(labels,r)).join(" / ");
    summary=routeCaption(labels,r);
  }
  if(!(node.cinema?resolveCinema(scene):resolvePerformance(scene)))
    throw Error("Cannot fit this change in the saved scene.");
  return {content:{type:"spawn_"+format,...scene},summary:"Cue "+(hit.state.index+1)+" · "+summary};
}
