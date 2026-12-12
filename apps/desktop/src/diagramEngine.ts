import { diagramError } from "@ls/catalog";

export type Label={text:string;x:number;y:number;w:number;h:number};
export type Chart={url:string;width:number;height:number;labels:Label[];actors:Omit<Label,"text">[]};
const cache=new Map<string,Promise<Chart>>();
let queue=Promise.resolve();

function render(code:string) {
  return new Promise<Chart>((resolve,reject)=>{
    const frame=document.createElement("iframe");
    frame.sandbox.add("allow-scripts");
    frame.setAttribute("aria-hidden","true");
    frame.tabIndex=-1;
    frame.className="diagram-engine";
    const {port1,port2}=new MessageChannel();
    const cleanup=()=>{clearTimeout(timer);port1.close();frame.remove();};
    const timer=window.setTimeout(()=>{cleanup();reject(Error("Diagram rendering timed out."));},12000);
    port1.onmessage=({data})=>{
      cleanup();
      if (data.error || typeof data.image!=="string" || data.image.length>1500000 ||
          !(data.width>0 && data.height>0) || !Array.isArray(data.labels)) {
        reject(Error(data.error || "Invalid diagram output."));return;
      }
      const chart={url:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(data.image),
        labels:data.labels,actors:data.actors,width:data.width,height:data.height};
      const image=new Image();
      image.src=chart.url;
      image.decode().then(()=>resolve(chart),()=>reject(Error("Could not display this diagram.")));
    };
    frame.onload=()=>frame.contentWindow?.postMessage(code,"*",[port2]);
    frame.src="/diagram-frame.html";
    document.body.append(frame);
  });
}

export const cachedDiagram=(code:string)=>cache.get(code);
export function renderDiagram(code:string):Promise<Chart>{
  const problem=diagramError(code);
  if(problem) return Promise.reject(Error(problem));
  const known=cache.get(code);
  if(known)return known;
  const next=queue.then(()=>render(code));
  queue=next.then(()=>{},()=>{cache.delete(code);});
  if(cache.size>=12)cache.delete(cache.keys().next().value!);
  cache.set(code,next);
  return next;
}

// Prefer a unique declaration over a reference. Never guess between
// repeated labels. The source view can always select a particular line.
export function labelLine(code:string,label:string){
  const lines=code.split("\n");
  const exact=lines.flatMap((s,i)=>s.trim()===label || s.trim().startsWith(label+" {") ? [i] : []);
  if(exact.length===1)return exact[0];
  const found=lines.flatMap((s,i)=>s.includes(label)?[i]:[]);
  return found.length===1?found[0]:undefined;
}
