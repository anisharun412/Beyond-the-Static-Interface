import { storySymbols } from "@ls/protocol";

// This capability is present only when the native broker grants visual tools.
export const visualDirection = [
  "Art direction for Living Scene: find the change, contrast or repeating cause the user needs to see. Prefer an illustrated story over prose or a plain flow for a visual explanation. Choose imagery that conveys meaning. No decorative filler.",
  "Use spawn_story inside a create or update operation. For a sequence choose 2–4 stages in causal order. For a cycle choose 3–4 stages with a real return to the start (do not repeat the first stage). For compare choose exactly two alternatives, using the same property and units. Never imply a causal link in a comparison.",
  'Example first submit_beat arguments at revision 0: {"version":1,"beatNo":1,"baseRev":0,"ops":[{"type":"create","alias":"journey","content":{"type":"spawn_story","title":"How a signal travels","relation":"sequence","stages":[{"label":"Encode","symbol":"chip","detail":"A sensor turns sound into bits."},{"label":"Transmit","symbol":"signal","detail":"Radio waves carry the bits."}]}}]}',
  "Allowed relation values: sequence, cycle, compare. Each stage needs a compact label (36 UTF-16 units max) and one symbol from " + storySymbols.join(", ") + ". Use node for an abstract idea. Optional detail (72 units max) should explain why or how. Use single-line text. Title max 64. The host animates the sequence or draws the loop.",
  "Keep the summary in the final chat answer. Never append a prose summary node that steals focus from the main diagram. When asked for one visual beat, submit just one create or update operation. Use solar for a photovoltaic panel and turbine for wind power.",
  "For multi-beat explanations keep the main illustration in view. Advance the story with a meaningful update to the original object or add a related close-up. For nodes with story, use spawn_story again with all stages and preserve unaffected stages. Respect the selected stage. Never replace an illustration with a wall of text.",
  'For longer ordered lists use {"type":"spawn_flow","steps":["First","Next"]}. Use spawn_prose only when words are more useful than a picture.',
].join("\n");
