import {round} from "./art.ts";

// Project circular wire along the longer axis of the authored box. Split
// each turn at the two tangencies and paint the return passes first.
// Adjacent paths share the same rounded endpoint, even after a seek.
export function winding(box:number[],count:number,color:string,signal?:string,size?:number){
  const [x,y,w,h]=box;
  const vertical=h>w;
  const length=Math.max(w,h),span=Math.min(w,h);
  const thickness=size??round(Math.min(12,span*.10,length/(count*3)));
  if(count<3 || count>10 || thickness<2 || thickness>18 || span<thickness*4)throw Error("wire size");
  const r=(span-thickness)/2;
  const depth=Math.min(.48*r,length/(count+3));
  const pitch=(length-thickness-2*depth)/count;
  if(pitch<1.5*thickness)throw Error("wire pitch");
  const k=.55228475;
  const point=(turn:number,offset:number,height:number)=>{
    const a=thickness/2+depth+pitch*turn+depth*offset,b=span/2+r*height;
    return round(x+(vertical?b:a))+" "+round(y+(vertical?a:b));
  };
  const dark=color.length===4?color.slice(1).replace(/./g,v=>v+v):color.slice(1);
  const shadow="#"+dark.replace(/../g,v=>Math.round(parseInt(v,16)*.55).toString(16).padStart(2,"0"));
  return [-1,1].flatMap(side=>Array.from({length:count},(_,i)=>{
    const a=i+(side===1?0:.5);
    const p=(t:number,u:number,v:number)=>point(a+t,u*side,v*side);
    const path="M"+p(0,0,-1)+"C"+[p(1/12,k,-1),p(1/6,1,-k),p(.25,1,0)].join(" ")+
      "C"+[p(1/3,1,k),p(5/12,k,1),p(.5,0,1)].join(" ");
    return {kind:"path" as const,path,color:side===1?color:shadow,size:thickness,signal};
  }));
}
