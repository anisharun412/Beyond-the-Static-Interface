import type {Mark,Studio} from "@ls/catalog";
import type {XY} from "@ls/simulation";

export const ink="#eaf2ff",muted="#a5b7d2",grid="#304360",panel="#182c46",warm="#ffc16d",dark="#0a1629";
export const round=(x:number)=>Math.round(x*100)/100;
// The player fills closed material contours. Return to each subpath's
// start explicitly for unfilled construction lines and wire cutaways.
export function traceOutline(d:string){
  return d.replace(/M([\d.+-]+ [\d.+-]+)([^MZ]*)Z/g,"M$1$2L$1");
}
export function drawing(title:string,steps:string[],background=dark):Studio{
  return {title,background,steps,frames:steps.map(()=>[])};
}
export function pen(marks:Mark[]){
  return {
    rect:(id:string,x:number,y:number,w:number,h:number,c:string,r=4)=>marks.push(["rect",id,round(x),round(y),round(w),round(h),c,r]),
    text:(id:string,x:number,y:number,value:string,c=ink,size=13)=>marks.push(["text",id,round(x),round(y),value,c,size]),
    value:(id:string,x:number,y:number,role:string,v:string|number,c=ink,size=13)=>
      marks.push(["text",id,round(x),round(y),role+" "+v,c,size,role]),
    dot:(id:string,x:number,y:number,r:number,c:string)=>marks.push(["circle",id,round(x),round(y),r,c]),
    line:(id:string,x:number,y:number,x2:number,y2:number,c=grid,w=1)=>marks.push(["line",id,round(x),round(y),round(x2),round(y2),c,w]),
    path:(id:string,d:string,c:string,w=2)=>marks.push(["path",id,d,c,w])
  };
}
type Target={id:string}|{members:string[];pivot:XY};
export function move(scene:Studio,frame:number,target:Target,pose:(t:number)=>number[]){
  const points=Array.from({length:13},(_,k)=>{
    const [x,y,a=0,s=1,o=1]=pose(k/12);
    return [x,y,a,s,o].map(round) as [number,number,number,number,number];
  });
  (scene.tracks??=[]).push({frame,...target,points});
}
