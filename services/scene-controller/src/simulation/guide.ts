import type {Program} from "@ls/simulation";

// Send only the relevant layout API for a recognized problem.
export function layoutGuide(kind:Program["kind"]){
  const common="Include layout and background. Invent a visual metaphor for this problem. Give the scene a distinct silhouette, color palette and purposeful motion. layout is a compact JS body, run once per cue on 480x240 with i, n and state. Use circle(id,x,y,r,color), rect(id,x,y,w,h,color,radius), path(id,d,color,strokeWidth), line(id,x,y,x2,y2,color,width) and optional motion(id,t=>[dx,dy,angle,scale,opacity]) on your artwork. Hex colors only. All text is computed. Never call text or readout. Use bind('key',x,y,size=14,color) for each required key once per cue. No value argument. Leave margins for centered role and value. Use only single quotes inside JS. Keep it under 16 marks per cue. Use paired:true for a second synchronized view. If a repair fails, keep exact inputs and omit layout to use the standard view. ";
  const channels={stack:"size or free with explicit capacity",queue:"size or free with explicit capacity",
    tcp:"flight or free",uart:"sent",crank:"travel",arm:"progress"};
  const motion=" For an instrument pointer use drive('artId','key',dx,dy,degrees=0) on a stationary shape. Its displacement and rotation follow the exact normalized value. Allowed keys: "+channels[kind]+". Draw it at zero, no other motion on that shape. Spread the composition across the canvas. Avoid duplicate views unless a second perspective adds information. ";
  return common+motion+requirements(kind);
}

function requirements(kind:Program["kind"]){
  switch(kind){
    case "stack":case "queue":
      return "Bind 'size', 'result' and every slot including empty ones: for(let j=0;j<state.span;j++){ /* invent positions, draw custom holders */ bind('slot'+j,x,y,16); } Slot numbers are printed 16 px above values. Keep slots fixed, separate by 44px or more. state.items[j] is {id,value} if occupied. state.size is count. Optional bind keys 'action', 'op', and if bounded 'free','capacity'. With capacity you may add bar('size',x,y,w,h,color) for occupancy. For an original second meter companionLayout is a separate body requiring bind('size',...).";
    case "tcp":
      return "Bind 'interval' (allow 220px wide), 'next', 'flight', 'free'. Use bar('flight',x,y,w,h,color) or bar('free',x,y,w,h,color) for exact portions of state.window. Each fills from left to right. state.left, state.right, state.next, state.flight and state.free are numbers. Optional companionLayout must bind flight and free.";
    case "uart":
      return "Bind 'tx' and every 'bit'+j from j=0 to 9. Include start and stop. Bit labels appear above values. state.bits[j] is 0 or 1. state.k is the current bit index. Optional bind 'sent', 'byte'. Use paired:true for a synchronized waveform.";
    case "crank":
      return "Use exactly one rig and TWO required attachments. Start with const p=rig(120,115,1); circle('wheel',p.shaftX,p.shaftY,p.radius+12,'#346'); follow('wheel','crank'); rect('piston',p.x-20,p.y-34,40,68,'#08b',6); follow('piston','slider'); Customize scale, shapes, colors and surrounding machine. The wheel turns about p.shaftX,p.shaftY. The piston moves by +/-p.radius along p.y. Center fixed cylinder guides around p.x,p.y. Optional bind 'ratio','angle','travel'. Use paired:true for the ready-made displacement graph, omit companionLayout. Keep layout under 900 characters in one line of valid JSON.";
    case "arm":
      return "Call const p=rig(x,y,s) once for a shoulder at x,y with 146*s reach above and on either side. Keep y near 190, s=0.7..1. Invent the workcell and end effector. REQUIRED: center the payload on p.x,p.y and attach it: rect('parcel',p.x-20,p.y-14,40,28,'#fb6',4);follow('parcel','load'); Optional bind 'shoulder','elbow'. Use paired:true for timing graph.";
  }
}
