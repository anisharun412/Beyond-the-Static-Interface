import {round} from "./art.ts";
import {z} from "zod";

const spec=z.strictObject({drawing:z.strictObject({
  count:z.number().int().min(3).max(9),
  color:z.string().regex(/^#[a-fA-F0-9]{6}$/),
  width:z.number().int().min(204).max(340),
  height:z.number().int().min(70).max(136),
  leads:z.enum(["straight","down","up"]),
  focus:z.enum(["left","right","wire"])
})});
export function wireParameters(){
  const {$schema:_,...parameters}=z.toJSONSchema(spec,{target:"draft-7"});
  return parameters;
}
export const wireBrief="Design a continuous wire illustration. Choose turn count, bright material hex color, coil width and height, lead direction and shot focus. The controller computes connected front and rear turns, terminal positions and brightness over the verified sequence. Return only drawing.";

export function wireFilm(input:unknown,cues:number){
  const {drawing:d}=spec.parse(input);
  const x=(480-d.width)/2,y=(174-d.height)/2;
  const size=round(Math.min(14,d.height*.115,d.width/(d.count*2.3)));
  // Use the exact endpoints of the projected half turns. Leads leave
  // tangentially and their terminal centers never depend on model guesses.
  const box=[x,y,d.width,d.height];
  const turns=winding(box,d.count,d.color,"T",size);
  const lead=(side:number)=>{
    const a=side<0?turns[d.count].path:turns[d.count-1].path;
    const coords=a.match(/[\d.]+/g)!.map(Number);
    const [u,v]=side<0?coords:coords.slice(-2);
    const end=240+side*(d.width/2+43);
    const h=d.leads==="straight"?v:d.leads==="up"?16:151;
    const bend=round(end-side*22);
    return {id:side<0?"left":"right",parts:[
      {kind:"path",path:"M"+u+" "+v+"C"+bend+" "+v+" "+bend+" "+h+" "+end+" "+h,
        color:d.color,size,signal:"T"},
      {kind:"disc",box:[end-10,h-10,20,20],color:"#b5cbd9"},
      {kind:"disc",box:[end-5,h-5,10,10],color:"#172534"}
    ]};
  };
  return {drawing:[lead(-1),lead(1),{id:"wire",parts:[{kind:"helix",box,size,count:d.count,color:d.color,signal:"T"}]}],
    shots:Array.from({length:cues},(_,i)=>!i || i===cues-1?"wide":i===1?d.focus:"wire")};
}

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
