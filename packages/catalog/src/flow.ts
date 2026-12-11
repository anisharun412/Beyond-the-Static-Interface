// A sequence of labels. It represents a diagram, never an executable workflow.
export interface FlowProps { steps: string[] }

// Measurements come from the host after reflow in the current band.
export function stepRegions(nodes: ReturnType<typeof describeFlow>, width: number, height: number,
  boxes: readonly { id: string; x: number; y: number; w: number; h: number }[]) {
  if (boxes.length !== nodes.length || ![width, height].every(n => Number.isFinite(n) && n > 0) ||
    boxes.some(({id,x,y,w,h}, i) => nodes[i].id !== id || ![x,y,w,h].every(Number.isFinite) ||
      x < 0 || y < 0 || w <= 0 || h <= 0 || x+w > width || y+h > height)) return [];
  return boxes.map(({id,x,y,w,h}, i) => ({ id, label: nodes[i].text,
    rect: { x: x/width, y: y/height, w: w/width, h: h/height } }));
}

export function describeFlow({ steps }: FlowProps, band: "focus" | "field") {
  return steps.flatMap((text, index) => {
    if (band === "field" && index !== 0 && index !== steps.length - 1) return [];
    return [{ id: "step-" + index, role: "step", index,
      text: band === "focus" ? text : Array.from(text).slice(0, 22).join("") }];
  });
}

export function verifyFlow(props: FlowProps, band: "focus" | "field", nodes: ReturnType<typeof describeFlow>) {
  const expected = describeFlow(props, band);
  return expected.length === nodes.length && expected.every((node, i) =>
    node.id === nodes[i].id && node.index === nodes[i].index &&
    node.role === nodes[i].role && node.text === nodes[i].text);
}
