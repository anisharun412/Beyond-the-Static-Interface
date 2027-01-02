// The complete brief stays legible and editable in the ordinary Chat draft.
// Only a single, intact final block is separated from the solver's question.
const divider="\n\nVisual reference v1\n";
const sourcesDivider="\n\nVisual sources v2\n";
export type VisualEvidence={source:string;observation:string};
const line=(s:string,n:number)=>s?.trim() && s.length<=n && !/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069]/.test(s);

export function evidenceBrief(question:string,sources:VisualEvidence[]){
  if(!question.trim() || question.includes(divider) || question.includes(sourcesDivider) ||
    sources.length<1 || sources.length>2 || sources.some(s=>!line(s.source,240)||!line(s.observation,300)))return "";
  const draft=question.trim()+sourcesDivider+sources.map(s=>s.source+"\n"+s.observation).join("\n");
  return draft.length<=4096?draft:"";
}
export function parseVisualBrief(text:string){
  if(text.includes(sourcesDivider)){
    const [question,body]=text.split(sourcesDivider);
    const rows=body.split("\n");
    if(rows.length!==2 && rows.length!==4)return {question:text};
    const sources:VisualEvidence[]=[];
    for(let i=0;i<rows.length;i+=2)sources.push({source:rows[i],observation:rows[i+1]});
    if(evidenceBrief(question,sources)!==text)return {question:text};
    return {question,reference:{...sources[0],sources}};
  }
  const [question,block,extra]=text.split(divider);
  const [source,observation,tail]=block?.split("\n")??[];
  if(!question?.trim() || extra!==undefined || tail!==undefined ||
     !source?.trim() || !observation?.trim() || source.length>200 || observation.length>300 ||
     /[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069]/.test(source+observation))
    return {question:text};
  return {question,reference:{source,observation}};
}

export function visualBrief(question:string,source:string,observation:string){
  const draft=question.trim()+divider+source.trim()+"\n"+observation.trim();
  return draft.length<=4096 && parseVisualBrief(draft).reference?draft:"";
}
