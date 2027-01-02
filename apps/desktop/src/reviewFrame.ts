import {partTree,type Figure,type Member,type Stage} from "@ls/catalog";
import type {Rect} from "@ls/protocol";
import {composeStage,displayStage,foreground,transfers} from "./stageLayout";
import {createElement,type ReactElement} from "react";
import {StageArt,WaterMark} from "./StageArt";
import {designStage,waterMark} from "./stageDesign";
import {createRoot} from "react-dom/client";
import {flushSync} from "react-dom";
import {StudioView} from "./AuthoredView";
import {Assembly} from "./Assembly";
import {Art,artworkAt,Layers,palette as tones} from "./LiveStage";
import {compileCue,frameShot,sampleCue} from "@ls/choreography";

type Point={x:number;y:number};
type Subject={op:number;rect:Rect;figure?:Figure;viewBox?:string;stage?:Stage;band:string;
  cause?:number;route?:{points:Point[];target:Point;source:Point}};
export type ReviewFrame={width:number;height:number;objects:Subject[]};
const palette=["#16796f","#c25c2c","#4167b2","#90509b","#508041","#a47b16"];
type Ink=CanvasRenderingContext2D;

function arrow(ctx:Ink,end:Point,angle:number,color="#11796b"){
  ctx.save();ctx.translate(end.x,end.y);ctx.rotate(angle);
  ctx.fillStyle=color;ctx.fill(new Path2D("M0 0L-10 -5V5Z"));ctx.restore();
}

function paintFigure(ctx:Ink,figure:Figure,viewBox:string|undefined,w:number,h:number,focus:boolean){
  const parts:Member[]=figure.design.parts;
  const key=focus && w>=420?Math.min(310,w*.37):0;
  const [x,y,width,height]=(viewBox??"-3 -3 106 106").split(" ").map(Number);
  const k=Math.min((w-key)/width,h/height);
  ctx.save();
  ctx.translate((w-key-k*width)/2-x*k,(h-height*k)/2-y*k);
  ctx.scale(k,k);
  const tree=partTree(parts);
  function draw(nodes:typeof tree){
    for(const {part,children} of nodes){
      const path=new Path2D(part.path);
      const color=palette[parts.indexOf(part)%palette.length];
      ctx.fillStyle="#fff";ctx.fill(path);
      ctx.fillStyle=color+"3d";ctx.fill(path);
      ctx.strokeStyle=color;ctx.lineWidth=.8;ctx.stroke(path);
      draw(children);
    }
  }
  draw(tree);
  ctx.restore();
  if(key){
    const step=Math.min(48,h/parts.length);
    ctx.font="600 16px Segoe UI";
    parts.forEach((p,i)=>{
      ctx.fillStyle=palette[i%palette.length];ctx.fillRect(w-key,i*step,5,step*.8);
      ctx.fillStyle="#183832";ctx.fillText(p.label,w-key+12,i*step+step*.53,key-20);
    });
  }
}

async function renderSvg(element:ReactElement,width:number,height:number,prepare:(svg:SVGSVGElement)=>void){
  const surface=document.createElement("div"),root=createRoot(surface);
  try{
    flushSync(()=>root.render(element));
    const svg=surface.querySelector("svg")!;
    prepare(svg);
    svg.setAttribute("width",String(width));svg.setAttribute("height",String(height));
    const image=new Image();
    image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await image.decode();
    return image;
  }finally{root.unmount();}
}

type Drawing=NonNullable<Stage["studio"]>;
type Mark=Drawing["frames"][number][number];
const artwork=(m:Mark)=>m[0]!=="text" && m[1].startsWith("art-");
function visibleDelta(a:Uint8ClampedArray,b:Uint8ClampedArray,threshold:number,minimum:number){
  for(let i=0;i<a.length;i+=4){
    if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>=threshold && --minimum===0)return true;
  }
  return false;
}

// Repaint at the current viewpoint with only the prior material colors.
// A pan, moving label or advancing graph cannot hide a fully occluded signal.
function priorPaint(scene:Drawing,index:number){
  if(!index || !scene.finish)return;
  const last=new Map(scene.frames[index-1].filter(artwork).map(m=>[m[1],m]));
  let changed=false;
  const marks=scene.frames[index].map(m=>{
    const before=last.get(m[1]);
    if(!before || before[0]!==m[0])return m;
    const slot=m[0]==="path"?3:m[0]==="circle"?5:6;
    if(before[slot]===m[slot] || !m.every((v,k)=>k===slot || v===before[k]))return m;
    const rgb=(s:string)=>s.slice(1).match(s.length===4?/./g:/../g)!.map(h=>parseInt(h.length===1?h+h:h,16));
    const from=rgb(String(before[slot]));
    if(!rgb(String(m[slot])).some((v,k)=>Math.abs(v-from[k])>=18))return m;
    changed=true;
    return before;
  });
  if(changed)return {...scene,frames:scene.frames.map((frame,i)=>i===index?marks:frame)};
}

// Compare with the very same frame minus the repeated vanes. Count
// high-contrast 3x3 interiors so a long hairline or the casing alone
// cannot pass as a readable blade. The review raster is always 480x240.
function visibleVanes(full:Uint8ClampedArray,base:Uint8ClampedArray,copies:number){
  const runs=new Uint16Array(480);
  let remaining=8*copies;
  for(let y=0;y<240;y++){
    let width=0;
    for(let x=0;x<480;x++){
      const i=(480*y+x)*4;
      const delta=.213*Math.abs(full[i]-base[i])+.715*Math.abs(full[i+1]-base[i+1])+
        .072*Math.abs(full[i+2]-base[i+2]);
      runs[x]=delta>=35?runs[x]+1:0;
      width=runs[x]>=3?width+1:0;
      if(width>=3 && --remaining===0)return true;
    }
  }
  return false;
}

export async function reviewStudioPixels({objects}:ReviewFrame){
  const canvas=document.createElement("canvas");
  canvas.width=480;canvas.height=240;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(!ctx || objects.length>2)throw Error("Review unavailable");
  const start=performance.now();
  let count=0;
  for(const {op,stage} of objects){
    const scene=stage?.studio;
    if(!scene || scene.frames.length>8)continue;
    const measured=!!scene.finish && scene.frames.every(f=>f.some(artwork));
    ctx.fillStyle=scene.background;ctx.fillRect(0,0,480,240);
    const blank=ctx.getImageData(0,0,480,240).data;
    for(const [index,marks] of scene.frames.entries()){
      if(!measured && !marks.some(m=>m[0]!=="text"))continue;
      const paint=async(drawing:Drawing,progress=1,omit?:RegExp)=>{
        if(performance.now()-start>4000)throw Error("Review timed out");
        const img=await renderSvg(createElement(StudioView,{scene:drawing,index,interactive:false,
          time:progress,progress,hold:()=>{}}),480,240,svg=>{
            svg.querySelectorAll("text").forEach(el=>el.remove());
            if(omit)svg.querySelectorAll("g[data-region]").forEach(g=>{
              if(omit.test(g.getAttribute("data-region")??""))g.remove();
            });
            if(measured)svg.querySelectorAll("g[data-region]").forEach(g=>{
              if(!g.getAttribute("data-region")?.startsWith("cue-"+index+"-art-"))g.remove();
            });
          });
        ctx.fillRect(0,0,480,240);ctx.drawImage(img,0,0);
        return ctx.getImageData(0,0,480,240).data;
      };
      const pixels=await paint(scene);
      count++;
      if(!visibleDelta(blank,pixels,16,measured?80:8))return "pixels:covered:"+op+":"+(index+1);
      // Compare the composited frame with the same projection minus the
      // named subject. A visible case, rule or caption cannot stand in for it.
      const prefix="subject-"+index+"-";
      const label=marks.find(m=>m[0]==="text" && m[1].startsWith(prefix));
      const id=label && "story-"+label[1].slice(prefix.length);
      if(id && /^story-[\w-]+$/.test(id) && marks.some(m=>m[1]===id) && marks.some(m=>m[1]==="take-"+index)){
        const omit=new RegExp("^cue-"+index+"-"+id+"$");
        if(!visibleDelta(pixels,await paint(scene,1,omit),24,16))return "pixels:subject:"+op+":"+(index+1);
      }
      const copies=marks.filter(m=>m[0]==="path" && /^art-rotor_r\d+$/.test(m[1])).length;
      if(copies && marks.some(m=>m[1]==="art-tracer_edge")){
        const vanes=/-art-rotor_r\d+$/;
        if(!visibleVanes(pixels,await paint(scene,1,vanes),copies))return "pixels:vanes:"+op+":"+(index+1);
        if(index && !visibleVanes(await paint(scene,.5),await paint(scene,.5,vanes),copies))
          return "pixels:vanes:"+op+":"+(index+1);
      }
      // A visible disc can still look stationary. Require a discernible
      // orientation mark on each wheel independently at the opening pose.
      if(!index && marks.some(m=>m[1]==="art-driver_index") && marks.some(m=>m[1]==="art-driven_index")){
        for(const role of ["driver","driven"]){
          const bare=await paint(scene,1,new RegExp("-art-"+role+"_index$"));
          if(!visibleDelta(bare,pixels,35,4))return "pixels:wheel:"+op+":1";
        }
      }
      const prior=measured && priorPaint(scene,index);
      if(prior && !visibleDelta(await paint(prior),pixels,5,12))return "pixels:frozen:"+op+":"+(index+1);
    }
  }
  return count?"pixels:pass:"+count:"pixels:unavailable";
}

async function paintStage(ctx:Ink,program:Stage,w:number,h:number){
  const stage=displayStage(program),cue=stage.cues.at(-1)!;
  const design=designStage(stage);
  const paper=design?.paper??stage.background??"#ffffff";
  const ink=design?.ink??foreground(paper),accent=design?.accent??(stage.cinema?ink:"#11796b");
  async function raster(element:ReactElement,width:number,height:number){
    return renderSvg(element,width,height,svg=>{
      svg.style.cssText=`--paper:${paper};--ink:${ink};color:${ink}`;
      if(design?.name==="signal" && svg.querySelector('[data-symbol="server"],[data-symbol="data"],[data-symbol="code"],[data-symbol="chip"]'))
        svg.style.setProperty("--art-ink","#5294b8");
    });
  }
  if(stage.studio){
    ctx.fillStyle=paper;
    ctx.fillRect(0,0,w,h-40);
    const drawing=createElement(StudioView,{scene:stage.studio,index:stage.cues.length-1,
      interactive:false,time:1,progress:1,hold:()=>{}});
    ctx.drawImage(await raster(drawing,w,h-40),0,0,w,h-40);
    ctx.fillStyle="#183832";ctx.font="16px Segoe UI";ctx.fillText(cue.caption,0,h-8,w);
    return;
  }
  if(stage.trace){
    const frame=stage.trace.frames.at(-1)!;
    ctx.fillStyle="#183832";ctx.font="16px Consolas";
    ctx.fillText(stage.trace.code[frame.line-1],0,24,w);
    ctx.fillText(frame.variables.map(v=>v.name+" = "+v.value).join("  "),0,52,w);
    ctx.fillText(frame.caption,0,h-8,w);
    return;
  }
  const topology=stage.cues.flatMap(c=>c.routes??[]);
  const layout=composeStage(stage,design,cue,w,h-40,36,stage.structure?topology:cue.routes);
  const routes=stage.structure==="cycle" || stage.structure==="network" || stage.structure==="comparison"
    ?topology.filter(e=>layout.points.has(e.from) && layout.points.has(e.to)):cue.routes;
  ctx.save();ctx.scale(w/layout.w,(h-40)/layout.h);
  ctx.fillStyle=paper;ctx.fillRect(0,0,layout.w,layout.h);
  const lens=frameShot(cue,layout,[]);
  if(stage.cinema){
    ctx.beginPath();ctx.rect(0,0,layout.w,layout.h);ctx.clip();
  }
  if(stage.scenery){
    const element=createElement("svg",{viewBox:"0 0 100 100",preserveAspectRatio:"none"},
      createElement(Layers,{layers:stage.scenery,time:1}));
    const depth=1+(lens.zoom-1)*.45;
    ctx.drawImage(await raster(element,layout.w,layout.h),lens.x*.45,lens.y*.45,layout.w*depth,layout.h*depth);
  }
  if(stage.cinema){
    ctx.translate(lens.x,lens.y);
    ctx.scale(lens.zoom,lens.zoom);
  }
  if(design){
    const {w,h,points}=layout;
    const element=createElement("svg",{},createElement(StageArt,{look:design.name,w,h,points,time:1,hasSun:design.hasSun}));
    ctx.drawImage(await raster(element,w,h),0,0,w,h);
  }
  ctx.strokeStyle=accent;ctx.lineWidth=2;
  for(const edge of transfers({...cue,routes},layout)){
    if(cue.routes?.[edge.index]?.cargo)continue;
    ctx.stroke(new Path2D(edge.d));arrow(ctx,edge.end,edge.angle*Math.PI/180,accent);
    if(edge.tag && edge.label){
      ctx.fillStyle=paper;ctx.fillRect(edge.tag.x-edge.tag.width/2,edge.tag.y-15,edge.tag.width,21);
      ctx.fillStyle=ink;ctx.font="14px Segoe UI";ctx.textAlign="center";
      ctx.fillText(edge.label,edge.tag.x,edge.tag.y,edge.tag.width);
    }
  }
  ctx.textAlign="center";
  const motion=sampleCue(compileCue(cue),1,false).motion;
  for(const [index,actor] of stage.actors.entries()){
    const p=layout.points.get(actor.id);
    if(!p)continue;
    const size=layout.size;
    const state=cue.states?.find(s=>s.id===actor.id);
    const hues=design?.tones??tones;
    const tone=actor.color??hues[index%hues.length];
    if(stage.structure || actor.layers){
      // Reuse the actual settled SVG artwork on a detached root. The only
      // components rendered here accept catalog-validated shape properties.
      const mark=design?.name==="watershed" && waterMark(actor)
        ?createElement(WaterMark,{actor,time:1}):stage.structure?createElement(Assembly,{actor,state,motion,tone}):
          createElement(Art,{actor:artworkAt(stage,actor,stage.cues.length-1),time:1});
      ctx.drawImage(await raster(mark,240,240),p.x-size/2,p.y-size/2,size,size);
    }else{
      ctx.fillStyle="#183832";ctx.font="bold "+Math.max(14,size*.35)+"px Segoe UI";
      ctx.fillText(actor.glyph??actor.label.slice(0,1),p.x,p.y+size*.12,size*.7);
    }
    ctx.fillStyle=paper;ctx.fillRect(p.x-layout.cell/2+5,p.y+size*.5,layout.cell-10,state?38:22);
    ctx.fillStyle=ink;
    ctx.font="600 16px Segoe UI";ctx.fillText(actor.label,p.x,p.y+size*.5+16,layout.cell-12);
    if(state)ctx.fillText(state.value,p.x,p.y+size*.5+34,layout.cell-12);
  }
  ctx.restore();
  ctx.fillStyle="#183832";ctx.font="16px Segoe UI";ctx.fillText(cue.caption,0,h-8,w);
}

// Only draw verified proposal data into a fresh, detached surface. No screen
// capture, page content, external assets or user-supplied markup.
export async function reviewFrame({width,height,objects}:ReviewFrame){
  if(!objects.length || objects.length>12 || !(width>0 && height>0))throw Error("Invalid review frame");
  const scale=Math.min(1200/width,900/height,1);
  const canvas=document.createElement("canvas");
  canvas.width=Math.ceil(scale*width);canvas.height=Math.ceil(scale*height);
  const ctx=canvas.getContext("2d");
  if(!ctx)throw Error("Review surface unavailable");
  ctx.scale(scale,scale);ctx.fillStyle="#f3f8f7";ctx.fillRect(0,0,width,height);
  ctx.lineJoin=ctx.lineCap="round";
  for(const {rect,op,figure,stage,viewBox,band,cause,route} of objects){
    if(route && cause && objects.some(o=>o.op===cause)){
      const {source,points,target}=route;
      ctx.beginPath();ctx.moveTo(source.x,source.y);
      for(const p of points)ctx.lineTo(p.x,p.y);
      ctx.lineTo(target.x,target.y);ctx.lineWidth=2;ctx.strokeStyle="#11796b";ctx.stroke();
      const last=points.at(-1)!;
      arrow(ctx,target,Math.atan2(target.y-last.y,target.x-last.x));
    }
    ctx.save();ctx.translate(rect.x,rect.y);ctx.beginPath();ctx.rect(0,0,rect.w,rect.h);ctx.clip();
    ctx.fillStyle="#fff";ctx.fillRect(0,0,rect.w,rect.h);
    ctx.fillStyle="#173b34";ctx.font="bold 21px Segoe UI";
    ctx.fillText(op+" · "+(figure?.title??stage?.title??""),12,28,rect.w-24);
    ctx.translate(12,42);
    if(figure)paintFigure(ctx,figure,viewBox,rect.w-24,rect.h-52,band==="focus");
    else if(stage && band==="focus")await paintStage(ctx,stage,rect.w-24,rect.h-52);
    ctx.restore();
  }
  return canvas.toDataURL("image/png");
}
