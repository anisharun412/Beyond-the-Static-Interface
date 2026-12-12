// The renderer consumes text nodes only. No HTML or executable markup.
export interface ProseProps { text: string; headingLevel?: number }

// The renderer supplies current node-local measurements after text reflow.
export function paragraphRegions(nodes: ReturnType<typeof describe>, width: number, height: number,
  boxes: readonly { id: string; x: number; y: number; w: number; h: number }[]) {
  if (![width, height].every(n => Number.isFinite(n) && n > 0) || boxes.length !== nodes.length) return [];
  if (boxes.some(({ id, x, y, w, h }, i) => id !== nodes[i].id ||
    ![x, y, w, h].every(Number.isFinite) || x < 0 || y < 0 || w <= 0 || h <= 0 ||
    x + w > width || y + h > height)) return [];
  return boxes.map(({ id, x, y, w, h }, i) => ({
    id, label: nodes[i].text, rect: { x: x / width, y: y / height, w: w / width, h: h / height },
  }));
}

export function describe(props: ProseProps, lod: "focus" | "field") {
  const paragraphs = props.text.split(/\n\s*\n/u).map(text => text.trim()).filter(Boolean);
  const visible = lod === "focus" ? paragraphs : paragraphs.slice(0, 2);
  return visible.map((text, index) => ({
    id: "paragraph-" + index,
    role: index === 0 && props.headingLevel ? "heading" : "paragraph",
    ...(index === 0 && props.headingLevel ? { level: props.headingLevel } : {}),
    text: lod === "field" ? Array.from(text).slice(0, 180).join("") : text,
  }));
}

export function verify(props: ProseProps, lod: "focus" | "field", nodes: ReturnType<typeof describe>) {
  const expected = describe(props, lod);
  return expected.length === nodes.length && expected.every((node, i) =>
    node.id === nodes[i].id && node.text === nodes[i].text && node.role === nodes[i].role &&
    node.level === nodes[i].level);
}
