// The path endpoints and visible payload are authoritative. The model can
// explain a local consequence but cannot narrate a second, unpainted hop.
type Actor={id:string;label:string};
type Transfer={payload:string;effect?:string;caption?:string};
const transport=/\b(?:ack(?:s|nowledg\w*)?|repl(?:y|ies|ied)|respond\w*|response|receipt|return\w*|back|reverse|send\w*|sent|receiv\w*|carr(?:y|ies|ied)|travel\w*|pass(?:es|ed|ing)?|transmi\w*|transfer\w*|forward\w*|deliver\w*|rout\w*|relay\w*|propagat\w*|dispatch\w*|broadcast\w*|push\w*|emit\w*|request\w*|command\w*|from|then|next|afterwards?)\b/i;
const normalized=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();

function localEffect(beat:Transfer,actors:Actor[],to:number){
  const clause=(beat.effect??beat.caption??"").trim().replace(/[.!]+$/,"");
  if(!clause || clause.length>128 || /[;!?→↔←]|\.\s|->|<-/.test(clause) || transport.test(clause))return "";
  if(/\b(?:only true|perfectly|guarantees?|eliminates? all)\b/i.test(clause))return "";
  const words=" "+normalized(clause)+" ";
  if(/\b\d+(?:\.\d+)?\s*[- ]?(?:[kmg]?hz|bits?|[munp]?[avc]|volts?|coulombs?)\b/i.test(clause))return "";
  // An icon does not establish the existence of a separate status display.
  // Keep display effects only when that surface is itself the destination.
  const surface=words.match(/\b(?:panel|screen|display|dashboard|monitor)\b/)?.[0];
  if(surface && !normalized(actors[to].label).split(" ").includes(surface))return "";
  for(const [i,a] of actors.entries()){
    if(i===to)continue;
    if([a.label,a.id].some(s=>normalized(s).length>1 && words.includes(" "+normalized(s)+" ")))return "";
  }
  return clause+".";
}

export function transferCaption(beat:Transfer,actors:Actor[],from:number,to:number){
  const {payload}=beat;
  if(/[;!?→↔←]|\.\s|->|<-|\b(?:then|sends?|sent|travels?|via|to|from)\b/i.test(payload))
    throw Error("Ambiguous transfer payload");
  const source=actors[from].label,target=actors[to].label;
  if(/\b(?:[munp]?v|(?:milli|micro|nano|pico)?volts?)\s+charge\b/i.test(payload) ||
    /\bmicrophone\b/i.test(source) && /\b(?:pre[- ]?amp\w*|amplifier|adc)\b/i.test(target) &&
    /\b(?:pressure|acoustic|sound)\s+(?:waves?|pulses?)\b/i.test(payload))throw Error("Inconsistent payload");
  const effect=localEffect(beat,actors,to);
  const route=source+" sends "+payload+" to "+target+".";
  if(!effect && /\b(?:ADC|analog.to.digital|quantizer)\b/i.test(target) &&
    /\b(?:analog|voltage)\b/i.test(payload))
    return route+" Sampling captures the input at intervals. Quantization maps each sample to a discrete level.";
  if(!effect && /\bencoder\b/i.test(target) && /\b(?:rotation|rotating|spin|motion)\b/i.test(payload))
    return route+" The encoder converts motion into a signal that represents position or movement.";
  return effect?route+" "+effect:route;
}
