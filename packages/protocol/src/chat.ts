// Shared by the composer and the trusted provider runner. Unknown routes stay
// on provider defaults instead of receiving unrecognised API fields.
export const geminiEndpoint="https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
export type Effort = "low" | "medium" | "high";
const levels: readonly Effort[] = ["low","medium","high"];

export function usesGeminiThinking(endpoint:string|undefined, model:string) {
  return endpoint===geminiEndpoint &&
    /^gemini-(?:(?:2\.5|3(?:\.\d+)?)-(?:flash(?:-lite)?|pro)|4(?:\.\d+)?-(?:neon|hydrogen|flash|pro))(?:-preview|-latest|-\d{3})?(?:-\d{2}-\d{2})?$/.test(model);
}

export function effortLevels(model:string|null, route?:{protocol:string;endpoint:string}):readonly Effort[] {
  if (!model) return [];
  if (!route || (route.protocol==="anthropic" && route.endpoint==="https://api.anthropic.com/v1/messages")) {
    return /^claude-(?:(?:opus-4-[678]|sonnet-4-6)|(?:opus|sonnet|fable|mythos)-5(?:-[125])?|haiku-5-5)(?:-\d{8})?$/.test(model) ? levels : [];
  }
  if (route.protocol!=="openai") return [];
  if (usesGeminiThinking(route.endpoint,model))
    return /^gemini-3-pro\b/.test(model) ? ["low","high"] : levels;
  if (route.endpoint==="https://api.groq.com/openai/v1/chat/completions")
    return /^(?:openai\/gpt-oss-(20|120)b|qwen\/qwen3\.8-27b)$/.test(model) ? levels : [];
  if (route.endpoint==="https://api.openai.com/v1/chat/completions")
    return /^(?:o[34](?:-mini)?|gpt-5(?:\.\d+)?(?:-mini|-nano)?)(?:-\d{4}-\d\d-\d\d)?$/.test(model) ? levels : [];
  return [];
}

// Explicit opt-outs remove write tools for this turn. The model handles
// contextual requests and other languages via its response policy.
export function textOnlyRequest(prompt:string) {
  const text=prompt.toLowerCase().replaceAll("’","'").replace(/[\s-]+/g," ").trim();
  if (/^(?:please )?(?:code only|(?:just|only) (?:the )?code)\b|(?:^|[.!?,] )(?:(?:please )?(?:give|show|return|output|provide) (?:me )?)?(?:code only|(?:just|only) (?:the )?code)[.!?,]*$/.test(text)) return true;
  if (/\b(?:text|words|prose) only\b|\b(?:only|just) (?:in |using )?(?:plain )?(?:text|words|prose)\b|\bin plain text\b/.test(text)) return true;
  if (/\b(?:stick|keep (?:it|this|the answer)) to plain text\b|(?:^|[.!?,] )(?:please )?plain text(?: please)?[.!?,]*$/.test(text)) return true;
  if (/\b(?:don't|do not) (?:visuali[sz]e|animate|draw|illustrate)\b|\bwithout (?:illustrating|drawing|visuali[sz]ing|animating) (?:this|it|anything)\b/.test(text)) return true;
  return /\b(?:no(?: need for)?|without|skip|avoid|(?:don't|do not) (?:want|need|show|include|use|generate|create|add)) (?:me )?(?:(?:a|an|the|any) )?(?:visuals?|visuali[sz]ations?|diagrams?|charts?|animations?|images?|pictures?|graphics?|scenes?)\b/.test(text);
}
