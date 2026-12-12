// This document has a unique opaque origin, no Tauri capabilities, no
// external data connections and a single private request/reply port.
mermaid.initialize({
  startOnLoad:false, securityLevel:"strict", htmlLabels:false, suppressErrorRendering:true,
  maxTextSize:8192, maxEdges:120, deterministicIds:true, deterministicIDSeed:"dyui",
  theme:"base", fontFamily:"Segoe UI, sans-serif",
  themeVariables:{
    primaryColor:"#e0f3ed",primaryTextColor:"#153c37",primaryBorderColor:"#23806e",
    lineColor:"#48726c",secondaryColor:"#ffedcc",tertiaryColor:"#e9effa",
    clusterBkg:"#f2f6fb",clusterBorder:"#abc2cc",edgeLabelBackground:"#fafaf8",
    fontSize:"16px",actorBkg:"#e0f3ed",actorBorder:"#23806e",actorTextColor:"#153c37"
  },
  flowchart:{curve:"basis",htmlLabels:false,nodeSpacing:35,rankSpacing:55},
});
window.addEventListener("message",async event=>{
  if(event.source!==parent || !event.ports[0])return;
  const port=event.ports[0];
  const code=event.data;
  try {
    if(typeof code!=="string" || code.length>8192)throw Error();
    await mermaid.parse(code);
    const {svg}=await mermaid.render("sceneGraph",code);
    const doc=new DOMParser().parseFromString(svg,"image/svg+xml");
    const root=doc.documentElement;
    if (root.localName!=="svg" || root.querySelector("script,iframe,object,embed,animate,set,animateTransform") ||
        root.querySelectorAll("*").length>12000)throw Error();
    root.removeAttribute("style");
    const box=root.viewBox.baseVal;
    const width=box.width,height=box.height;
    if (!(width>0 && height>0 && width<32000 && height<32000))throw Error();
    root.setAttribute("width",width);
    root.setAttribute("height",height);
    // Measure text in the local SVG for hit testing. No SVG or user HTML
    // is ever inserted in the parent. Ambiguous matches stay source-only.
    const mounted=document.importNode(root,true);
    document.body.replaceChildren(mounted);
    const labels=[];
    for (const el of mounted.querySelectorAll("text,foreignObject")) {
      const text=el.textContent.trim();
      const r=el.getBoundingClientRect(), a=mounted.getBoundingClientRect();
      if(text && r.width && r.height && labels.length<300) labels.push({text,
        x:(r.left-a.left)/a.width,y:(r.top-a.top)/a.height,w:r.width/a.width,h:r.height/a.height});
    }
    // Transparent crops let the host reveal whole nodes in visual order
    // on the same clock as scene motion. The full image is the final frame.
    const bounds=mounted.getBoundingClientRect();
    const actors=Array.from(mounted.querySelectorAll("g.node, g.architecture-service, g.actor, g.mindmap-node"))
      .map(node=>node.getBoundingClientRect())
      .filter(r=>r.width>10 && r.height>10)
      .map(r=>({x:Math.max(0,(r.left-bounds.left-2)/bounds.width),y:Math.max(0,(r.top-bounds.top-2)/bounds.height),
        w:(r.width+4)/bounds.width,h:(r.height+4)/bounds.height}))
      .sort((a,b)=>width>height ? a.x-b.x || a.y-b.y : a.y-b.y || a.x-b.x);
    const image=new XMLSerializer().serializeToString(root);
    if(image.length>1500000)throw Error();
    port.postMessage({image,width,height,labels,actors:actors.length<=24 ? actors : []});
  } catch(error) {
    const line=String(error?.message).match(/line\s+(\d+)/i)?.[1];
    port.postMessage({error:line ? "Check Mermaid syntax near line "+line+"." : "Cannot render this diagram. Check the syntax and simplify complex views."});
  } finally {port.close();}
});
