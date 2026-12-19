import {z} from "zod";
import {geminiEndpoint} from "@ls/protocol";
import {modelSchema} from "@ls/simulation";

const groqEndpoint="https://api.groq.com/openai/v1/chat/completions";

// Describe only what this adapter implements. Never infer a provider's
// authorization, billing or native Agent support from a model name.
export function providerPolicy(protocol:string|undefined,endpoint:string|undefined,model:string){
  const chat=protocol==="openai";
  const adapter=!chat?"messages":endpoint===geminiEndpoint?"gemini":
    endpoint===groqEndpoint?"groq":"chat";
  return {
    adapter,
    directScenes:adapter==="chat" && /(?:^|\/)deepseek[-/]/i.test(model),
    previewEligible:adapter==="groq",
    concurrency:1, nativeDelegation:false
  } as const;
}

// Capability-free data envelopes for the eventual specialist pilot. These
// are not scene operations. Only the controller can admit a new proposal.
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const identity=z.strictObject({
  version:z.literal(1),session:id,exploration:id,turn:id,requestId:id,
  revision:z.number().int().nonnegative(),role:z.enum(["simulation","visual"])
});
const description=z.string().trim().min(1).max(512);
const scope=identity.extend({
  objective:description,
  selection:z.strictObject({node:id,region:id,contentVersion:id}).optional()
});
const computation=modelSchema.omit({art:true,layout:true,companionLayout:true,background:true,accent:true,paired:true});
const frames=z.array(z.record(id,z.union([z.number(),z.array(z.number()).max(32)]))).min(2).max(8);
const job=z.discriminatedUnion("role",[
  scope.extend({role:z.literal("simulation"),diagnostic:description.optional()}),
  scope.extend({role:z.literal("visual"),verifiedFrames:frames})
]);
const proposal=z.discriminatedUnion("role",[
  identity.extend({role:z.literal("simulation"),program:computation}),
  identity.extend({role:z.literal("visual"),art:modelSchema.shape.art.unwrap()})
]);
function bounded(input:unknown){
  const json=JSON.stringify(input);
  if(!json || new TextEncoder().encode(json).length>16384)throw Error("Specialist envelope too large");
  return input;
}
export function parseJob(input:unknown){return job.parse(bounded(input));}
export function matchProposal(active:ReturnType<typeof parseJob>,input:unknown){
  const reply=proposal.parse(bounded(input));
  for(const key of identity.keyof().options){
    if(active[key]!==reply[key])throw Error("Stale specialist proposal");
  }
  return reply;
}
