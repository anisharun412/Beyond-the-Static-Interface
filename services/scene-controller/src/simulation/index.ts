import {luminance,checkStudio,type Studio} from "@ls/catalog";
import {dark,grid,ink,muted,panel,warm} from "./art.ts";
import {textOnlyRequest} from "@ls/protocol";
import {drawingIssue} from "../drawing-review.ts";
import {InvalidSimulation,program,type Program} from "@ls/simulation";
import {armViews,crankViews} from "./machines.ts";
import {verifySimulation} from "./verify.ts";
import {bindLayouts} from "./bindings.ts";
import {collectionViews,tcpViews,uartViews} from "./data-views.ts";

export const simulationTool={type:"function",function:{
  name:"simulate_system",
  description:"Compute and animate a stack, queue, fixed TCP send window, UART 8N1, slider-crank or planar two-link arm. Use for supported examples before drawing by hand. Only send the inputs relevant to kind. The simulation generates the whole answer.",
  parameters:{type:"object",additionalProperties:false,required:["kind"],properties:{
    kind:{type:"string",enum:["stack","queue","tcp","uart","crank","arm"]},
    operations:{type:"array",minItems:1,maxItems:7,items:{type:"string"},
      description:"Required for empty stack or queue. Strings in order: push 2, push 7, pop, peek OR enqueue A, enqueue B, dequeue, peek. Use short values."},
    capacity:{type:"integer",minimum:1,maximum:8,description:"Only for a bounded stack or queue."},
    start:{type:"integer",description:"TCP initial sequence number"},
    window:{type:"integer",description:"TCP fixed width in bytes"},
    sent:{type:"integer",description:"TCP bytes transmitted before the ACK"},
    ack:{type:"integer",description:"TCP cumulative ACK, from start through start + sent"},
    byte:{type:"integer",minimum:0,maximum:255,description:"UART byte in decimal (0x41 is 65)."},
    rodRatio:{type:"number",minimum:2,maximum:5,description:"Optional connecting rod length divided by crank radius, default 3."},
    from:{type:"array",items:{type:"number"},minItems:2,maxItems:2,description:"Optional arm initial [shoulder,relative elbow] degrees. Default [100,-45]."},
    to:{type:"array",items:{type:"number"},minItems:2,maxItems:2,description:"Optional arm final [shoulder,relative elbow] degrees. Default [28,12]."},
    paired:{type:"boolean",description:"Include a synchronized companion when useful. Defaults on for crank, arm and UART. Use true for a requested meter or graph."},
    layout:{type:"string",description:"Original 480x240 main view. Bare JS drawing body executed separately per step. Use state, bind and artwork as directed. All labels come from bind."},
    companionLayout:{type:"string",description:"Optional independent JS drawing body for a paired view instead of the standard synchronized meter or signal."},
    background:{type:"string",description:"Background for the authored views, #RRGGBB."},
    theme:{type:"string",enum:["paper","midnight"],description:"Visual style. Paper for a light technical plate, midnight for a dark instrument display."},
    accent:{type:"string",description:"Optional accent color #RRGGBB contrasting with the theme."}
  }}
}};

// This hint only changes the tool offered first. It never submits a turn.
export function likelySystem(prompt:string){
  if(!prompt || textOnlyRequest(prompt) || /\b(?:mermaid|source code|implement|dashboard|custom ui|write a function|compare)\b/i.test(prompt))return;
  if(/\b(?:push|pop|peek)\b/i.test(prompt) && /\b(?:stack|lifo)\b/i.test(prompt))return "stack";
  if(/\b(?:queue|fifo)\b/i.test(prompt) && /\b(?:enqueue|dequeue|peek|slots?|fill|add)\b/i.test(prompt))return "queue";
  if(/\btcp\b/i.test(prompt) && /\b(?:ack|acknowledg\w*)\b/i.test(prompt) && /\bwindow\b/i.test(prompt))return "tcp";
  if(/\buart\b/i.test(prompt) && /\b(?:byte|8n1|0x[\da-f]+)\b/i.test(prompt))return "uart";
  if(/\bcrank(?:shaft)?\b/i.test(prompt) && /\b(?:piston|slider|sliding)\b/i.test(prompt))return "crank";
  if(/\btwo[ -]link\b/i.test(prompt) && /\barm\b/i.test(prompt))return "arm";
}

function checkInputs(p:Program,prompt:string){
  const requested=likelySystem(prompt);
  if(requested && p.kind!==requested)throw new InvalidSimulation("Check the requested system. The input describes "+requested+".");
  if(p.kind==="uart"){
    const bytes=[...prompt.matchAll(/\b0x([a-f\d]{1,2})\b/gi)];
    if(bytes.length===1 && parseInt(bytes[0][1],16)!==p.byte)
      throw new InvalidSimulation("Convert the requested hexadecimal byte to decimal exactly.");
  }
  if(p.kind==="tcp"){
    const ack=prompt.match(/\back\s*=?\s*(\d+)\b/i);
    const width=prompt.match(/\b(\d+)[ -]bytes?\s+(?:send\s+)?window\b/i);
    const sent=prompt.match(/\b(?:sent|sending|send|transmit|transmitting)\s+(\d+)\s+bytes?\b/i);
    const start=prompt.match(/\b(?:starting at|start at|start=|initial sequence number(?: of)?)\s*(\d+)\b/i);
    if((ack && +ack[1]!==p.ack) || (width && +width[1]!==p.window) ||
      (sent && +sent[1]!==p.sent) || (start && +start[1]!==p.start))
      throw new InvalidSimulation("Use the exact ACK, start, sent byte count and window width in the question.");
  }
  if(p.kind==="stack" || p.kind==="queue"){
    // Check explicit literal operands in simple examples. More general natural
    // language is interpreted by the model, never run as a program.
    const capacity=prompt.match(/\b(\d+)[ -]slots?\b|\bcapacity(?: of)?\s+(\d+)\b/i);
    if(capacity && +(capacity[1]??capacity[2])!==p.capacity)
      throw new InvalidSimulation("Use the capacity specified in the question.");
    const supplied=[...prompt.matchAll(/\b(push|enqueue)(?:\s*\(\s*|\s+)(-?\d+|[A-Z])(?=[,.)\s]|$)|\b(pop|dequeue|peek)\b/gi)];
    const explicit=supplied.filter(v=>v[1]);
    const singleExample=explicit.length>=2 && !/\b(?:repeat|twice|times|initially|initial|instead)\b/i.test(prompt) &&
      explicit.length===(prompt.match(/\b(?:enqueue|push)\b/gi)??[]).length &&
      !/\b(?:push|enqueue)\s+-?\d+\s*(?:,|and)\s*-?\d+/i.test(prompt);
    if(singleExample){
      const expected=supplied.map(v=>v[1]?v[1].toLowerCase()+" "+v[2]:v[3].toLowerCase());
      const actual=p.operations.map(op=>op.replace(/[()]/g," ").trim().replace(/\s+/g," ").replace(/^[a-z]+/i,v=>v.toLowerCase()));
      if(expected.length!==actual.length || actual.some((v,i)=>v!==expected[i]))
        throw new InvalidSimulation("Use the exact sequence of actions and values in the prompt. Include each removal once.");
    }
  }
}

export function simulate(input:unknown,prompt="",output?:unknown):Studio[]{
  const parsed=program.safeParse(input);
  if(!parsed.success){
    const field=parsed.error.issues[0].path[0];
    throw new InvalidSimulation("Invalid "+String(field??"simulation input")+". Send only inputs for the selected kind and optional layout fields. Do not supply results or captions.");
  }
  const p=parsed.data;
  if(p.companionLayout && p.paired===false)throw new InvalidSimulation("Set paired=true to author a companion.");
  if(p.companionLayout)p.paired=true;
  checkInputs(p,prompt);
  const paper=p.theme==="paper" || (!p.theme && (p.kind==="stack" || p.kind==="arm"));
  const base=paper?"#f3f6f8":"#101e35";
  const bright=luminance(base)+.05,chosen=p.accent?luminance(p.accent)+.05:bright;
  const palette=new Map([[dark,"#f3f6f8"],["#101e35","#ffffff"],[muted,"#435970"],
    [grid,"#b4c4cf"],[ink,"#152d44"],[panel,"#d9e4ec"],[warm,"#b04218"]]);
  const accent=p.accent && !palette.has(p.accent) && Math.max(bright/chosen,chosen/bright)>=4.5?
    p.accent:paper?"#006e77":"#52e3cc";
  let scenes:Studio[];
  switch(p.kind){
    case "stack":case "queue":scenes=collectionViews(p,accent);break;
    case "tcp":scenes=tcpViews(p,accent);break;
    case "uart":scenes=uartViews(p,accent);break;
    case "crank":scenes=crankViews(p,accent);break;
    case "arm":scenes=armViews(p,accent);break;
  }
  for(const scene of scenes){
    if(paper){
      scene.background=palette.get(scene.background)??scene.background;
      for(const frame of scene.frames)for(const mark of frame){
        const key=mark[0]==="path"?3:mark[0]==="text" || mark[0]==="circle"?5:6;
        const color=mark[key] as string;
        mark[key]=palette.get(color)??color;
      }
    }
    const checked=checkStudio(scene);
    if("error" in checked)throw new InvalidSimulation(checked.error);
    const issue=drawingIssue(scene);
    if(issue)throw new InvalidSimulation(issue);
  }
  verifySimulation(p,scenes);
  if(!p.layout && !p.companionLayout)return scenes;
  const bound=bindLayouts(p,scenes,output);
  for(const [j,view] of bound.entries()){
    if(view===scenes[j])continue;
    const checked=checkStudio(view);
    const issue="error" in checked?checked.error:drawingIssue(view);
    if(issue)throw new InvalidSimulation((j?"Companion layout. ":"Main layout. ")+issue);
  }
  return bound;
}
