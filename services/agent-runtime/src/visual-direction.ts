import { storySymbols } from "@ls/protocol";

// This capability is present only when the native broker grants visual tools.
export const visualDirection = [
  "Free-form means original subjects, drawings and typography, never Mermaid. For formal diagrams use spawn_diagram. Keep independent participants as separate scene nodes, each with its own alias. Connect effects to causes via cause. Reveal changes across beats when useful.",
  "For independent comparisons, steps or items the user might pin, move or compare, create a spawn_subject per item in the same beat. title (48 max), detail (240 max), optional glyph (8 max). On follow-up use update by id. Reuse existing actors and objects instead of repeating the whole scene.",
  'Independent comparison example for "How do these storage methods differ?": '+JSON.stringify({version:1,beatNo:1,baseRev:0,ops:[
    {type:"create",alias:"stack",content:{type:"spawn_subject",title:"Stack",glyph:"LIFO",detail:"Takes the newest item first, like lifting the top plate."}},
    {type:"create",alias:"queue",content:{type:"spawn_subject",title:"Queue",glyph:"FIFO",detail:"Takes the oldest item first, like serving the first customer in line."}}
  ]}),
  "For a mechanism or simultaneous intervention use spawn_performance. Structure: process (chain), network (branches), hierarchy, comparison or cycle. Use 2–5 causal cues. For comparisons and short cycles show ALL actor ids in cast order in visible on EVERY cue. Show the differing outcomes simultaneously. Change states, focus and routes instead of hiding participants.",
  "Actor={id,label,glyph?,parts?}. Prefer a meaningful illustrated glyph, @ followed by one of "+storySymbols.join(", ")+". Otherwise use a fitting Unicode glyph or assemble 1–4 distinct parts from core, ring, blades, rays, wave, stack, vessel, filament, plate, signal, orbit. Use filament for lamps only. No coordinates, timing or styling.",
  "Cue={caption,visible,focus?,states?,routes?}. states=[{id,value,activity}] for visible actors, once each. activity: active, idle, blocked, rising or falling. Show each actor in at least one cue. focus is a visible id. routes=[{from,to,label?,group?}] transfer between distinct visible actors. Use group 1 for simultaneous flows, 2 for consequences etc. Group all routes per cue or omit groups to infer timing. Include actual flows where relevant, never invented data.",
  "Limits: title 80 characters, 24 actors and 24 cues, 12 routes per cue. Letter-led ASCII ids up to 24 with digits, _ or -. Single-line label 48, glyph 8, caption 240, route label and state value 32. Use cue-INDEX-ID from scope to update scene.nodes[].performance. Only update legacy spawn_stage with its original schema.",
  'Performance content example: '+JSON.stringify({type:"spawn_performance",title:"Signal split",structure:"network",
    actors:[{id:"s",label:"Source",glyph:"@signal"},{id:"a",label:"Speaker",parts:["core","ring"]},{id:"b",label:"Meter",parts:["wave"]}],
    cues:[{caption:"Both receive the signal.",visible:["s","a","b"],routes:[{from:"s",to:"a",group:1},{from:"s",to:"b",group:1}]},
      {caption:"The meter works even with sound muted.",visible:["s","a","b"],states:[{id:"a",value:"Muted",activity:"idle"}],routes:[{from:"s",to:"b"}]}]}),
  "spawn_diagram takes title (80 max), code (Mermaid up to 120 lines and 8192 characters). Choose erDiagram, flowchart, sequenceDiagram, classDiagram, stateDiagram-v2, mindmap, timeline, gantt, gitGraph or architecture-beta. No fences, styling, links, directives, clicks or HTML. Repair syntax errors and update by id using scene.nodes[].mermaid.",
  "For original artwork spawn_visual takes title (44 max), caption (96 max) and 1–32 layers. Each has path (absolute SVG starting M) or circle [cx,cy,r], local bounds 4..96, fill or stroke #RGB or #RRGGBB, width 0.1..16. Optional draw:true, delay 0..75 percent, frames of 1–8 [dx,dy,rotationDegrees,scalePercent,opacityPercent] poses ending automatically at identity. Multiple drawings may be separate create operations.",
  "For an explicitly requested illustrated strip use spawn_story with title (64), relation sequence, cycle or compare and stages [{label,symbol,detail?}] using the glyph names without @. Use 2–4 stages, 3–4 for cycle or 2 for compare. Limit label to 36 and detail to 72. For ordered steps use spawn_flow with steps. Keep summaries in chat.",
].join("\n");
