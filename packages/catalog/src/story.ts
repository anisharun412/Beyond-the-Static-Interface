import { storySymbols } from "@ls/protocol";

export { storySymbols };
export interface Story {
  title: string;
  relation: "sequence" | "cycle" | "compare";
  stages: { label: string; symbol: typeof storySymbols[number]; detail?: string }[];
}

export function describeStory(story: Story, band: "focus" | "field") {
  const title = { id:"title", role:"heading", text:story.title };
  if (band === "field") return [title];
  return [title, ...story.stages.map(({label,detail},i) => ({
    id:"step-" + i, role:"step", text:detail ? label + "\n" + detail : label,
  }))];
}

export function storyRegions(story:Story, band:"focus"|"field") {
  return describeStory(story,band).map(({id,text})=>({id,label:text}));
}

export function verifyStory(story: Story) {
  const n = story.stages.length;
  return story.relation === "compare" ? n === 2 : n >= (story.relation === "cycle" ? 3 : 2) && n <= 4;
}
