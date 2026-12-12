// This module is content-addressed and shared by the private controller and
// the renderer. Changing the bundled grammar requires a new identity.
export const grammar = "mermaid@12.4.1";
export type Diagram = {title:string; code:string};

const families = /^(?:flowchart|graph|erDiagram|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|architecture-beta|mindmap|timeline|gitGraph|gantt|pie|journey|quadrantChart|requirementDiagram|C4(?:Context|Container|Component|Dynamic|Deployment)|block(?:-beta)?|xychart(?:-beta)?|sankey-beta|packet(?:-beta)?|kanban|radar-beta|treemap-beta)(?:\s|$)/;
const unsafe = /[\u0000-\u0008\u000b-\u001f\u007f]|%%|---\s*\n\s*(?:config|title):|<\s*\/?\s*[a-z!]|(?:https?|javascript|data|file|blob|vbscript):\/\/|(?:javascript|vbscript):|(?:url|expression)\s*\(|@[\s]*\{|^\s*(?:click|link|links|callback|style|classDef|linkStyle|cssClass|href|accDescr|accTitle)\b|;\s*(?:click|style|linkStyle|classDef|href)\b|#(?:x[\da-f]+|\d+);/im;

export function diagramError(code:string):string | undefined {
  if (typeof code!=="string" || !code.trim() || code.length>8192) return "Use 1–8192 characters of Mermaid source.";
  if (!families.test(code.trim())) return "Start with a supported Mermaid diagram type, without Markdown fences.";
  if (unsafe.test(code)) return "Use plain diagram syntax without HTML, links, styling, directives or comments.";
  if (code.split("\n").length>120 || code.split("\n").some(line=>line.length>512) ||
      (code.match(/--|==|\.\.|->|~>|;/g)?.length ?? 0)>240)
    return "Split the diagram into smaller views. Use at most 120 lines, each up to 512 characters.";
}

export function diagramRegions(diagram:Diagram) {
  return [{id:"diagram-title",role:"heading",text:diagram.title},
    ...diagram.code.split("\n").flatMap((text,i)=>text.trim()
      ? [{id:"source-"+i,role:"line",text}] : [])];
}
