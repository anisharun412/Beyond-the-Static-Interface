import {textOnlyRequest} from "@ls/protocol";

const formulaMap={type:"object",additionalProperties:{type:"string",minLength:1,maxLength:320}};
const number={type:"number"};
const string={type:"string"};
export const modelTool={type:"function",function:{
  name:"simulate_model",
  description:"Run an original deterministic engineering model before drawing it. Use for numerical dynamics and state machines outside the dedicated tools. The tool computes the answer.",
  parameters:{type:"object",additionalProperties:false,
    required:["title","assumption","initial","next","checks","signals","steps"],
    properties:{
      title:{type:"string",maxLength:52},assumption:{type:"string",maxLength:160},
      initial:{type:"object",additionalProperties:{anyOf:[number,{type:"array",items:number,maxItems:32}]}},
      next:{...formulaMap,description:"Simultaneous expressions using prior state. Each destination must be initialized."},
      derive:{...formulaMap,description:"Optional ordered expressions for new variables computed before checks at every tick."},
      checks:{type:"array",minItems:1,maxItems:8,items:{...string,minLength:1,maxLength:320},description:"Invariant comparisons that must hold at every tick, including zero."},
      substeps:{type:"integer",minimum:1,maximum:12,description:"Ticks per cue after the initial cue. Default 1."},
      signals:{type:"array",minItems:1,maxItems:6,description:"Fixed short labels and units. Use time and variable placeholders only in steps.",items:{type:"object",additionalProperties:false,
        required:["key","label"],properties:{key:{...string,maxLength:20},label:{...string,maxLength:22},unit:{...string,maxLength:10},min:number,max:number}}},
      steps:{type:"array",minItems:2,maxItems:8,items:{...string,minLength:1,maxLength:200},description:"Initial caption first. Use {name} placeholders for computed values."},
      art:{type:"array",maxItems:32,items:{type:"array",items:{anyOf:[number,string]}},
        description:"Preferred original drawing. Each shape is an array. Coordinates are numbers or equation strings in the current state. Readouts added automatically."},
      layout:{type:"string",description:"Advanced alternative to art. JS drawing body using state, i, n, bind, bar, drive and drawing helpers. No wrapper."},
      paired:{type:"boolean",description:"Add a second synchronized signal history."},
      companionLayout:{type:"string",description:"Optional second JS drawing body instead of history."},
      background:{type:"string",description:"#RRGGBB"},accent:{type:"string",description:"#RRGGBB"}
    }}
}};

// Prioritize the model tool for worked engineering questions. The same tool
// stays available for unfamiliar subjects without any domain registration.
// Recognize an explicit sampled process without maintaining a list of
// engineering nouns. Require both a rate/change law and a time sequence.
function sampledProcess(prompt:string){
  return /\b(?:per|each|every)\s+(?:\d+\s+)?(?:seconds?|minutes?|ticks?|steps?|hours?)\b/i.test(prompt) &&
    /\b(?:at|after)\s+\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?(?:\s*,\s*|\s+and\s+)\d+/i.test(prompt);
}
export function likelyModel(prompt:string){
  return !!prompt && !textOnlyRequest(prompt) &&
    !/\b(?:mermaid|source code|write a function|implement|dashboard)\b/i.test(prompt) &&
    (/\b(?:simulat\w*|time steps?|state machine|capacitor|resistor|inductor|circuit|voltage|spring|oscillator|cache|scheduler|pipeline|register|processor|flip.flop|feedback|control loop|counter|algorithm|discrete|throughput|conservation|kinematics|velocity|acceleration|cooling|decay)\b/i.test(prompt) ||
      sampledProcess(prompt) ||
      /\b(?:tank|tanks|reservoirs?)\b/i.test(prompt) && /\d\s*(?:m?l|milliliters?|liters?|litres?)\s*(?:per\s+|\/)(?:s|sec|second|min|minute|h|hour)\b/i.test(prompt));
}
export const sampleGuide="Use exactly one step per requested time including zero. Compute signals in their display units (V/ohms gives A, multiply by 1000 for mA). Set paired:true for a requested history. Show only the quantities requested as signals. Keep time in captions. Preserve the stated rate law.";
export const computationGuide="Use simulate_model first if a worked example fits. Send fields directly. No kind, program wrapper or supplied results. " +sampleGuide+" "+
  "Include every requested output as a computed signal, including cumulative totals. Match the requested sample times exactly. Use short qualitative captions with {variable} substitutions. Never estimate ratios or write out measurements in captions. Derive them and use placeholders. " +
  "State names are short ASCII identifiers. Write plain math strings, not JS, in next, derive and checks. Use + - * / % ^, comparisons == != < <= > >=, && ||, condition ? a : b, abs sqrt exp log sin cos floor min max, vector[index], len sum find set(a,i,x) swap(a,i,j), pi and tick. " +
  "tick=0 on initial. Each next reads OLD values then increments tick. Declare every updated variable in initial. Derive new names from current state. Use meaningful checks including initial. Keep input numbers and assumptions explicit. Each signal names one scalar key with a short label and optional unit and bounds. ";
export const artGuide="Use art for an original depiction of the mechanism. Omit layout and companionLayout. Design 4–12 shapes on a 480 by 174 canvas. Use JSON arrays [rect,id,x,y,w,h,color,radius], [circle,id,x,y,r,color], [line,id,x1,y1,x2,y2,color,width], [path,id,svgPath,color,width]. Quote shape names, unique short ids and #RRGGBB colors. Size must stay positive. Animate numeric fields using math strings in current variables, e.g. [\"circle\",\"probe\",\"50+30*tick\",80,8,\"#ffb342\"]. No state. prefix. No code or text shapes. Labels and values are added automatically. Use paired:true for a synchronized history. Keep the response short, valid JSON. Respect text-only requests.";
export const modelGuide=computationGuide+artGuide;
export function computationTool(){
  const tool=structuredClone(modelTool);
  const fields=tool.function.parameters.properties;
  for(const name of ["layout","art","companionLayout","accent","background"])Reflect.deleteProperty(fields,name);
  return tool;
}
