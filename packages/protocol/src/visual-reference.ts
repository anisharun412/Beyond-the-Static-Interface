// The complete brief stays legible and editable in the ordinary Chat draft.
// Only a single, intact final block is separated from the solver's question.
const divider="\n\nVisual reference v1\n";
export function parseVisualBrief(text:string){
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
