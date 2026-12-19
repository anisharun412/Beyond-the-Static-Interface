import {textOnlyRequest} from "@ls/protocol";

const formulaMap={type:"object",additionalProperties:{type:"string"}};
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
      checks:{type:"array",minItems:1,maxItems:8,items:string,description:"Invariant comparisons that must hold at every tick, including zero."},
      substeps:{type:"integer",minimum:1,maximum:12,description:"Ticks per cue after the initial cue. Default 1."},
      signals:{type:"array",minItems:1,maxItems:6,items:{type:"object",additionalProperties:false,
        required:["key","label"],properties:{key:string,label:string,unit:string,min:number,max:number}}},
      steps:{type:"array",minItems:2,maxItems:8,items:string,description:"Initial caption first. Use {name} placeholders for computed values."},
      layout:{type:"string",description:"JS drawing body using state, i, n, bind, bar, drive and drawing helpers. No wrapper."},
      paired:{type:"boolean",description:"Add a second synchronized signal history."},
      companionLayout:{type:"string",description:"Optional second JS drawing body instead of history."},
      background:{type:"string",description:"#RRGGBB"},accent:{type:"string",description:"#RRGGBB"}
    }}
}};

// Prioritize the model tool for worked engineering questions. The same tool
// stays available for unfamiliar subjects without any domain registration.
export function likelyModel(prompt:string){
  return !!prompt && !textOnlyRequest(prompt) &&
    !/\b(?:mermaid|source code|write a function|implement|dashboard)\b/i.test(prompt) &&
    /\b(?:simulat\w*|time steps?|state machine|capacitor|resistor|inductor|circuit|voltage|spring|oscillator|cache|scheduler|pipeline|register|processor|flip.flop|feedback|control loop|counter|algorithm|discrete|throughput|conservation|kinematics|velocity|acceleration|cooling|decay)\b/i.test(prompt);
}
export const modelGuide="Use simulate_model first if a worked example fits. Send fields directly. No kind, program wrapper or supplied results. " +
  "State names are short ASCII identifiers. Write plain math strings, not JS, in next, derive and checks. Use + - * / % ^, comparisons == != < <= > >=, && ||, condition ? a : b, abs sqrt exp log sin cos floor min max, vector[index], len sum find set(a,i,x) swap(a,i,j), pi and tick. " +
  "tick=0 on initial. Each next reads OLD values then increments tick. Declare every updated variable in initial. Derive new names from current state. Use meaningful checks including initial. Keep input numbers and assumptions explicit. Each signal names one scalar key with a short label and optional unit and bounds. " +
  "Design an original layout as one short JS body using single quotes. Use 480x240 local art, i, n, state.key and rect, circle, line or path. Bind every signal once per cue with bind('key',x,y,14,'#ffffff'). All text comes from bind. No literal text calls. Use bar('key',x,y,w,h,color) or drive('artId','key',dx,dy) to animate your stationary art from the signal minimum to maximum. Use paired:true for a synchronized history, omit companionLayout. Limit to 4–6 short captions and 12 marks per cue. If layout fails, simplify it or omit layout for a computed instrument view. Respect text-only requests.";
