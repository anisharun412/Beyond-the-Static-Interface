import {z} from "zod";

// One source contract for authoring, storage and deterministic re-compilation.
// Bindings use local part IDs. The corresponding paint key is story-<id>.
export const text=(n:number)=>z.string().trim().min(1).max(n).regex(/^[^\r\n<>{}]+$/);
export const id=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,17}$/);
export const ink=z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);
const outline=z.string().max(250).regex(/^[MLHVQCZA\d.,\s+-]+$/i);
export const part=z.strictObject({
  id,label:text(28),role:z.enum(["shell","inside","body"]),
  mountedOn:id.nullish().describe("Rigid parent id. Moves with the parent in every working view."),
  surfaceOf:id.nullish().describe("Axial artwork only. Clip-fit this painted mark or telescoping insert to its material id. Omit mountedOn for paint."),
  copies:z.number().int().min(2).max(6).nullish().describe("Repeat a single painted motif along its parent material at even spacing."),
  roundFace:z.boolean().nullish().describe("Fit a solid circular face into this path's bounds in front view. Keep markings separate."),
  path:outline,color:ink,stroke:z.number().min(0).max(8).nullish(),
  profile:outline.nullish(),finish:z.enum(["linework","solid"]).nullish(),
  leaves:z.number().int().min(4).max(9).nullish()
});
export const shot=z.strictObject({
  view:z.enum(["wide","section","close","exploded","profile"]),
  focus:id,caption:text(230),
  frameWith:id.nullish().describe("Include this second part in the frame with the focus."),
  camera:z.enum(["push","follow","reveal"]).nullish().describe("Push in slowly, track changing geometry, or pull out for context."),
  lengthRatio:z.number().min(.5).max(1.6).nullish().describe("Absolute fraction of original coupling length. 1 restores rest. Omit to hold."),
  secondRatio:z.number().min(.5).max(1.6).nullish().describe("Optional second material length relative to its own rest length. Omit to hold."),
  inspect:z.enum(["left","right","center","top","bottom"]).nullish().describe("Optional tight framing on a stationary detail during a close shot."),
  sweep:z.strictObject({rail:id,to:z.number().min(.1).max(.9),color:ink}).nullish()
    .describe("One horizontal slide on a fixed rectangular rail. Focus its small contact. The highlighted length follows the contact to this fraction from the left and stays there."),
  motion:z.enum(["rotate","vibrate","press","swing","expand","slide","pulse","hold"]).nullish(),
  reshape:outline.nullish(),axis:z.enum(["x","y"]).nullish(),
  bend:z.number().min(-20).max(20).nullish().describe("Absolute vertical deflection of a horizontal strip from rest. Negative up, positive down, 0 resets. Include all bonded layers in together."),
  support:z.enum(["left","right","ends"]).nullish(),
  together:z.array(id).max(3).nullish(),
  meet:id.nullish().describe("Fixed receiver id for a close slide or press that touches and returns."),
  stopBefore:id.nullish().describe("Fixed part id a close slide approaches without touching. Never combine with meet."),
  backing:id.nullish().describe("Optional fixed surface behind meet. The host seats the receiver against it."),
  reveal:id.nullish().describe("Optional separate effect that first appears on impact, such as an imprint."),
  opening:z.number().min(.1).max(.85).nullish()
});
const section=z.strictObject({material:id,moving:id,
  response:z.number().min(0).max(1).nullish().describe("Transverse shape change. 0 for sliding folds, 0.8 for rubber that bulges or necks.")});
export const coupling=section.extend({fixed:id,axis:z.enum(["x","y"]),
  second:section.nullish().describe("Optional next material and final rigid end. The first moving end is their shared separator.")});
export const plan=z.strictObject({title:text(80),paper:ink,square:z.boolean().nullish(),parts:z.array(part).min(3).max(10),
  coupling:coupling.nullish().describe("Optional axial assembly. Name a fixed solid, a deformable span and its moving end. Drive with lengthRatio only."),
  finish:z.enum(["alloy","luminous","section","flat"]).nullish(),
  shots:z.array(shot).min(3).max(5)});

export const semanticGraph=z.strictObject({
  version:z.literal(1),
  mode:z.enum(["story","layers","slider"]),
  plan,
  wiring:z.strictObject({highEnd:z.enum(["left","right"]),model:z.literal("linear-unloaded"),start:z.number().min(.1).max(.9).optional()}).optional()
});
export type SemanticGraph=z.infer<typeof semanticGraph>;

export function graphIssue(graph:SemanticGraph,frames:readonly (readonly (readonly unknown[])[])[]){
  const {parts,shots,coupling:c}=graph.plan;
  const ids=new Set(parts.map(p=>p.id));
  if(ids.size!==parts.length || shots.length!==frames.length ||
      Boolean(graph.wiring)!==(graph.mode==="slider"))return "Invalid semantic scene.";
  const edges:(string|null|undefined)[]=[c?.fixed,c?.material,c?.moving,c?.second?.material,c?.second?.moving];
  for(const p of parts){
    edges.push(p.mountedOn,p.surfaceOf);
    if(!frames.every(f=>f.some(m=>m[1]==="story-"+p.id)))return "Missing part artwork.";
    const seen=new Set([p.id]);
    let parent=p.mountedOn??p.surfaceOf;
    while(parent){
      if(seen.has(parent))return "Circular attachment.";
      seen.add(parent);
      const next=parts.find(n=>n.id===parent);
      parent=next?.mountedOn??next?.surfaceOf;
    }
  }
  for(const s of shots)edges.push(s.focus,s.frameWith,s.meet,s.stopBefore,s.backing,s.reveal,s.sweep?.rail,...s.together??[]);
  if(edges.some(v=>v!=null && !ids.has(v)))return "Unknown part in relationship.";
  if(graph.wiring && (!ids.has("wiper") || !ids.has("rail") || !shots.some(s=>s.focus==="wiper" && s.sweep?.rail==="rail")))
    return "Missing sliding contact.";
}
