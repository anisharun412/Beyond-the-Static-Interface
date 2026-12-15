import {partTree,type Figure,type Member,type Stage} from "@ls/catalog";
import type {Rect} from "@ls/protocol";
import {compose,displayStage,transfers} from "./stageLayout";
import {createElement} from "react";
import {createRoot} from "react-dom/client";
import {flushSync} from "react-dom";
import {Assembly} from "./Assembly";
import {Art,palette as tones} from "./LiveStage";
import {compileCue,sampleCue} from "@ls/choreography";

type Point={x:number;y:number};
type Subject={op:number;rect:Rect;figure?:Figure;viewBox?:string;stage?:Stage;band:string;
  cause?:number;route?:{points:Point[];target:Point;source:Point}};
export type ReviewFrame={width:number;height:number;objects:Subject[]};
const palette=["#16796f","#c25c2c","#4167b2","#90509b","#508041","#a47b16"];
type Ink=CanvasRenderingContext2D;

function arrow(ctx:Ink,end:Point,angle:number){
  ctx.save();ctx.translate(end.x,end.y);ctx.rotate(angle);
  ctx.fillStyle="#11796b";ctx.fill(new Path2D("M0 0L-10 -5V5Z"));ctx.restore();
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

async function paintStage(ctx:Ink,program:Stage,w:number,h:number){
  const stage=displayStage(program),cue=stage.cues.at(-1)!;
  const topology=stage.cues.flatMap(c=>c.routes??[]);
  const layout=compose(cue,w,h-40,36,stage.structure?topology:cue.routes);
  const routes=stage.structure==="cycle" || stage.structure==="network" || stage.structure==="comparison"
    ?topology.filter(e=>layout.points.has(e.from) && layout.points.has(e.to)):cue.routes;
  ctx.save();ctx.scale(w/layout.w,(h-40)/layout.h);
  ctx.strokeStyle="#11796b";ctx.lineWidth=2;
  for(const edge of transfers({...cue,routes},layout)){
    ctx.stroke(new Path2D(edge.d));arrow(ctx,edge.end,edge.angle*Math.PI/180);
    if(edge.tag && edge.label){
      ctx.fillStyle="#163f37";ctx.font="14px Segoe UI";ctx.textAlign="center";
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
    const tone=actor.color??tones[index%tones.length];
    if(stage.structure || actor.layers){
      // Reuse the actual settled SVG artwork on a detached root. The only
      // components rendered here accept catalog-validated shape properties.
      const surface=document.createElement("div"),root=createRoot(surface);
      try{
        flushSync(()=>root.render(stage.structure?createElement(Assembly,{actor,state,motion,tone}):
          createElement(Art,{actor,time:1})));
        const svg=surface.querySelector("svg")!;
        svg.style.cssText="--paper:white;--ink:#183832;color:#183832";
        svg.setAttribute("width","240");svg.setAttribute("height","240");
        const image=new Image();
        image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));
        await image.decode();
        ctx.drawImage(image,p.x-size/2,p.y-size/2,size,size);
      }finally{root.unmount();}
    }else{
      ctx.fillStyle="#183832";ctx.font="bold "+Math.max(14,size*.35)+"px Segoe UI";
      ctx.fillText(actor.glyph??actor.label.slice(0,1),p.x,p.y+size*.12,size*.7);
    }
    ctx.fillStyle="#183832";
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
