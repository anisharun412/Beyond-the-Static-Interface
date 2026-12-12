import type { RegionHit } from "@ls/protocol";

// Use the browser's hit target after clipping, scrolling and text reflow.
export function readHit(nodeId: string, card: HTMLElement, target: EventTarget | null,
  modality: "pointer" | "keyboard"): RegionHit | undefined {
  const regionOf = (node: Node | null) => {
    const element = node instanceof Element ? node : node?.parentElement;
    const region = element?.closest<HTMLElement>("[data-region]");
    return region && card.contains(region) ? region : undefined;
  };
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.rangeCount === 1) {
    const range = selection.getRangeAt(0);
    if (card.contains(range.startContainer) || card.contains(range.endContainer)) {
      const region = regionOf(range.startContainer);
      if (!region || region !== regionOf(range.endContainer)) return;
      const prefix = range.cloneRange();
      prefix.selectNodeContents(region);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = prefix.toString().length;
      const end = start + range.toString().length;
      if (start === end) return;
      return { nodeId, modality: "text", regionId: region.dataset.region, selection: { start, end } };
    }
  }
  const regionId = target instanceof Node ? regionOf(target)?.dataset.region : undefined;
  return { nodeId, modality, ...(regionId && { regionId }) };
}
