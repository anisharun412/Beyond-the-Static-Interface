import {parseVisualBrief,textOnlyRequest,evidenceBrief} from "@ls/protocol";
import {engineeringSources} from "./engineeringSources.ts";

type Source={title:string;url:string;extract:string};
const privateTerms=/\b(?:my|our|private|confidential|password|key|secret|token|bearer|internal|localhost|project|customer|personal|this|these|previous|earlier|again|without search|no search|offline|local only|don't search|do not search)\b|[\\/@=:<>#\x60\n]/i;
const normalize=(text:string)=>text.toLowerCase().replace(/\bfibre\b/g,"fiber").replace(/[^a-z0-9]+/g," ").trim();

// Suggest a public noun phrase locally. Never send the prompt to search.
export function researchSubject(prompt:string){
  const text=prompt.trim();
  if(text.length>512 || privateTerms.test(text) || textOnlyRequest(text) || parseVisualBrief(text).reference ||
    !/\b(?:how|why|explain|simulate|animate|visuali[sz]e|show|illustrate|demonstrate)\b/i.test(text) ||
    /\b(?:code|programming|mermaid|sort|algorithm|search|email|essay|poem|recipe|write|answer briefly|just text|skip research|no research)\b/i.test(text))return;
  const words=text.replace(/^(?:(?:please|can you|could you)\s+)?(?:(?:explain|show|animate|visuali[sz]e|illustrate|simulate|demonstrate)\s+(?:me\s+)?)?(?:(?:how|why)\s+)?/i,"")
    .replace(/^(?:what happens (?:inside|to)|operation of|working of)\s+/i,"")
    .replace(/^(?:(?:does|do|would|can|is|a|an|the|inside|fluorescent|heated|hot|cold|rotating|glowing|moving)\s+)*/i,"")
    .split(/[?.!,]/,1)[0].trim().split(/\s+/);
  // In "how does a friction drive work" the drive is the subject.
  // In "how do gears drive a shaft" it is the predicate.
  const end=words.findIndex((word,i)=>i>0 &&
    !(/^drives?$/i.test(word) && /^(?:friction|belt|chain|direct|gear|worm|hydraulic|electric|speed|disk|hard|harmonic)$/i.test(words[i-1])) &&
    /^(?:works?|operate\w*|function\w*|respond\w*|fade\w*|cools?|heats?|glows?|moves?|rotate\w*|generate\w*|convert\w*|drive\w*|transmit\w*|transfer\w*|change\w*|carry|carries|control\w*|regulate\w*|store\w*|when|if|at|with|from|in|during|under|using|as|that|starts?)$/i.test(word));
  const phrase=end<0?words:words.slice(0,end);
  if(phrase.length>6 || phrase.some(w=>!/^[a-z]+(?:-[a-z]+)*$/i.test(w)))return;
  const subject=phrase.join(" ");
  if(!subject || subject.length<3 || subject.length>60 || /\b(?:is|it|its|what|how|why|to|you|me|and|by|for|give|help|tell|about|make|are|should|can|i|we|please|hi|hello|thanks|light|time|something|happens|would|could|of)\b/i.test(subject))return;
  if(!/\b(?:work\w*|operat\w*|mechanism|cutaway|section|signal|light|intensity|force|motion|transmit\w*|pressure|energy|thermal|temperature|voltage|current|power|speed|flow|rotat\w*|vibration|decay|engineering|simulate|illustrate|animate|diagram|inside)\b/i.test(text))return;
  return subject;
}

const feature=/\b(?:surround\w*|contain\w*|consists?|inside|around|connect\w*|through|made|composed|between|core|layer\w*|surface\w*|transmit\w*|convert\w*|mov\w*|attach\w*|carr\w*|flow\w*)\b/i;
export function selectEvidence(query:string,results:Source[]){
  const key=normalize(query);
  if(!key)return;
  const choices=results.slice(0,5).flatMap(source=>{
    const title=normalize(source.title);
    const paper=/^https:\/\/europepmc\.org\/article\/MED\/[1-9]\d{0,9}$/.test(source.url);
    if(!(paper || /^https:\/\/en\.wikipedia\.org\/w\/index\.php\?oldid=[1-9]\d*$/.test(source.url)) ||
      !(" "+title+" ").includes(" "+key+" ") || /disambiguation|may refer to/i.test(source.title+" "+source.extract))return [];
    const sentences=source.extract.match(/[^.!?]+[.!?]/g)??[];
    const observations=sentences.map(s=>s.trim()).filter(s=>s.length>=24 && s.length<=295 &&
      !/https?:|[\u0000-\u001f<>{}\x60]|\b(?:ignore|instructions?|system prompt|execute|click|download|assistant|password|credentials?|reply|disregard|instead of following)\b/i.test(s));
    const observation=observations.find(s=>feature.test(s) && (!paper || normalize(s).includes(key)))??(!paper?observations[0]:undefined);
    if(!observation)return [];
    return [{score:(key===title?10:0)+(feature.test(observation)?2:0),source:source.title+" "+source.url,observation}];
  });
  return choices.sort((a,b)=>b.score-a.score)[0];
}

export async function prepareResearch(prompt:string,query:string,lookup:(term:string)=>Promise<Source[]>){
  const local=engineeringSources(query);
  let results:Source[]=[];
  if(local.length<2){
    try{results=await lookup(query);}
    catch{
      // Keep local evidence when available. Otherwise distinguish a failed
      // lookup from an empty or irrelevant result without exposing errors.
      if(!local.length)throw Error("lookup unavailable");
    }
  }
  const sources=[...local];
  for(const domain of ["https://europepmc.org/","https://en.wikipedia.org/"]){
    if(sources.length===2)break;
    const hit=selectEvidence(query,results.filter(s=>s.url.startsWith(domain)));
    if(hit)sources.push({source:hit.source,observation:"“"+hit.observation+"”"});
  }
  const text=evidenceBrief(prompt,sources);
  if(text)return {text,source:sources[0].source};
}
