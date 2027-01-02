import {z} from "zod";
import {checkStudio,type Studio} from "@ls/catalog";
import {id} from "@ls/catalog/semantic";
import {drawingTime,sampleMotion,sampleStudio} from "@ls/choreography";
import {compileGraph,sliderRequirements} from "./simulation/storyboard.ts";

const sampleSchema=z.strictObject({index:z.int().min(0).max(7),progress:z.number().min(0).max(1),
  entrance:z.number().min(0).max(1)});
type Scope={regionId?:string;studioSample?:unknown};

// Same interpolation and transform samples as StudioView. Inner art has
// its own entrance clock. Never infer its time from the outer scene frame.
export function sampledPart(scene:Studio,scope:Scope){
  const sample=sampleSchema.safeParse(scope.studioSample);
  if(!sample.success)return;
  const {index,progress,entrance}=sample.data,frame=scene.frames[index];
  const prefix="cue-"+index+"-";
  if(!frame || !scope.regionId?.startsWith(prefix))return;
  const key=scope.regionId.slice(prefix.length);
  const time=drawingTime(frame,index,entrance,progress);
  const layers=sampleStudio(scene.frames,index,time);
  const layer=layers.find(l=>!l.departing && l.mark[1]===key);
  if(!layer)return;
  const transforms=(scene.tracks??[]).flatMap(t=>t.frame===index && ("id" in t?t.id===key:t.members.includes(key))
    ?[{pivot:"id" in t?"center":t.pivot,pose:sampleMotion(t.points,progress)}]:[]);
  const opacity=transforms.reduce((n,t)=>n*t.pose[4],layer.opacity);
  if(opacity<=(scene.semantic?.plan?.parts?.length ? .15 : 0))return;
  const part=scene.semantic?.plan.parts.find(p=>"story-"+p.id===key);
  // A swept span begins at the left edge and ends exactly at the contact.
  // Read its actual painted coordinates, including rounding and easing.
  const path=(id:string)=>{
    const mark=layers.find(l=>!l.departing && l.mark[0]==="path" && l.mark[1]==="story-"+id)?.mark;
    return typeof mark?.[2]==="string"?mark[2].match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)?.map(Number):undefined;
  };
  const rail=path("rail"),span=path("sweptLength"),wire=scene.semantic?.wiring;
  const position=wire && span && rail && rail[2]>rail[0]?(span[2]-rail[0])/(rail[2]-rail[0]):undefined;
  return {index,progress,mark:layer.mark,transforms,opacity,part:part?.id,
    ...(wire && position!=null && position>=0 && position<=1 && {slider:{positionFromLeft:position,
      highEnd:wire.highEnd,outputFraction:wire.highEnd==="right"?position:1-position,
      assumption:"Linear track, negligible load. Relative to the terminal voltage span. Illustrative, not measured."}})};
}

const target=z.enum(["left","right"]);
const patch=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("swapEnds")}),
  z.strictObject({action:z.literal("setHighEnd"),end:target}),
  z.strictObject({action:z.literal("slide"),direction:target}),
  z.strictObject({action:z.literal("mount"),parent:id.nullable()}),
  z.strictObject({action:z.literal("frameWith"),partner:id.nullable()}),
  z.strictObject({action:z.literal("response"),amount:z.number().min(0).max(1)})
]);

export function editSelected(input:unknown,scope:Scope,change:unknown,question:string){
  const checked=checkStudio(input);
  if("error" in checked || !checked.data.semantic)throw Error("Select an editable storyboard.");
  const scene=checked.data,graph=checked.data.semantic;
  const state=sampledPart(scene,scope);
  if(!state?.part)throw Error("Select a visible part with a current playback sample.");
  const edit=patch.parse(change);
  const {parts,shots,coupling}=graph.plan;
  const selected=parts.find(p=>p.id===state.part)!;
  const shot=shots[state.index];
  const w=graph.wiring;
  const request=sliderRequirements(question);
  const swap=/\b(?:swap|reverse|switch|invert|flip)\b.{0,48}\b(?:connections?|wiring|ends?|terminals?|polarity|leads?)\b/i.test(question);
  if(w && (swap && edit.action!=="swapEnds" || request.direction && edit.action!=="slide"))
    throw Error("The edit must match the requested motion or wiring change.");
  let summary:string;
  if(edit.action==="mount"){
    if(w || selected.surfaceOf || selected.mountedOn===edit.parent || !selected.mountedOn && !edit.parent)
      throw Error("Select a changeable attachment.");
    if(edit.parent && !parts.some(p=>p.id===edit.parent))throw Error("Unknown parent.");
    selected.mountedOn=edit.parent;
    summary=edit.parent?selected.label+" now follows "+parts.find(p=>p.id===edit.parent)!.label+".":selected.label+" is detached.";
  }else if(edit.action==="frameWith"){
    if(shot.focus!==selected.id || edit.partner===selected.id || edit.partner && !parts.some(p=>p.id===edit.partner) ||
        (shot.frameWith??null)===edit.partner)throw Error("Select the shot focus and a different existing partner.");
    shot.frameWith=edit.partner;
    summary="Updated the framing for "+selected.label+".";
  }else if(edit.action==="response"){
    const span=[coupling,coupling?.second].find(s=>s?.material===selected.id);
    if(!span || (span.response??0)===edit.amount)throw Error("Select a coupled material and a different response.");
    span.response=edit.amount;
    summary="Updated the illustrated transverse response of "+selected.label+".";
  }else{
    const pose=state.slider,sweep=shots[2]?.sweep;
    if(!w || !pose || !sweep || !["rail","wiper","handle","pins"].includes(selected.id))
      throw Error("Select the slider contact, handle, terminals or track.");
    const start=pose.positionFromLeft;
    w.start=start;
    if(edit.action==="slide"){
      if(request.direction && request.direction!==edit.direction || swap)throw Error("Conflicting motion.");
      const goal=edit.direction==="left"?.15:.85;
      if((goal-start)*(edit.direction==="left"?-1:1)<.03)throw Error("The contact is already near that end.");
      sweep.to=goal;
      summary="The wiper moves "+edit.direction+" from the selected position. With negligible load, its output "+
        (w.highEnd===edit.direction?"rises.":"falls.");
    }else{
      const next=edit.action==="swapEnds"?(w.highEnd==="left"?"right":"left"):edit.end;
      if(next===w.highEnd || request.high && request.high!==next)throw Error("Choose the other high terminal.");
      w.highEnd=next;
      sweep.to=start;
      summary="The "+next+" terminal is now high. The contact stays at "+(100*start).toFixed(2)+
        "% from the left. For a linear track with negligible load the output is "+
        (100*(1-pose.outputFraction)).toFixed(2)+"% of the span above the low terminal.";
    }
  }
  const result=compileGraph(graph);
  return {scene:result,summary};
}
