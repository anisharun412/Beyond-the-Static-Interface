import type {Mark,Studio} from "@ls/catalog";
import {arm,InvalidSimulation,runCollection,runTcp,slider,uartBits,type Program} from "@ls/simulation";

// Audit the actual outgoing tuple payload, after geometry and palette changes.
// The witness is recomputed from the bounded program, never from a caption.
export function verifySimulation(program:Program,views:Studio[]){
  const [main,other]=views;
  function requireState(valid:boolean){
    if(!valid)throw new InvalidSimulation("The rendered simulation disagrees with its computed state.");
  }
  function label(frame:Mark[],id:string,value:string){
    const m=frame.find(m=>m[1]===id);
    requireState(m?.[0]==="text" && m[4]===value);
  }
  function near(a:number,b:number){requireState(Math.abs(a-b)<.02);}
  function point(view:Studio,i:number,key:string,k:number){
    const t=view.tracks?.find(t=>t.frame===i && ("id" in t?t.id===key:t.members.includes(key)));
    if(!t?.points[k])throw new InvalidSimulation("Missing simulation motion samples.");
    return t.points[k];
  }
  const paired=program.paired??["crank","arm","uart"].includes(program.kind);
  requireState(views.length===(paired?2:1) && views.every(v=>v.frames.length===main.frames.length));
  if(program.kind==="stack" || program.kind==="queue"){
    const states=runCollection(program);
    requireState(main.frames.length===states.length);
    for(const [i,s] of states.entries()){
      const f=main.frames[i];
      requireState(main.steps[i]===s.caption);
      label(f,"op","Operations "+i);
      label(f,"size","Size "+s.items.length);
      label(f,"action","Action "+s.action);
      label(f,"result","Result "+(s.blocked?"blocked":s.result?.value??(i?"added":"ready")));
      const cells=f.filter((m):m is Extract<Mark,["rect",...unknown[]]>=>m[0]==="rect" && /^item\d+$/.test(m[1]));
      const inside=cells.filter(m=>program.kind==="queue" || m[2]<250);
      requireState(inside.length===s.items.length);
      for(const [j,item] of s.items.entries()){
        label(f,item.id+"v",item.value);
        requireState(inside[j]?.[1]===item.id);
        if(j){
          const prev=inside[j-1];
          requireState(program.kind==="stack"?inside[j][3]<prev[3]:inside[j][2]>prev[2]);
        }
      }
      if(s.action==="pop" && s.result){
        label(f,s.result.id+"v",s.result.value);
        requireState(cells.some(m=>m[1]===s.result!.id && m[2]>294));
      }
      if(other){
        label(other.frames[i],"number",String(s.items.length));
        if(program.capacity)label(other.frames[i],"free","Free "+(program.capacity-s.items.length));
      }
    }
  }else if(program.kind==="tcp"){
    const states=runTcp(program);
    requireState(main.frames.length===states.length);
    for(const [i,s] of states.entries()){
      requireState(main.steps[i]===s.caption && s.flight+s.available===program.window);
      label(main.frames[i],"interval","["+s.left+", "+s.right+")");
      label(main.frames[i],"next","Next byte "+s.cursor);
      for(const view of views){
        label(view.frames[i],"flight","In flight "+s.flight);
        label(view.frames[i],"free","Available "+s.available);
      }
    }
  }else if(program.kind==="uart"){
    const bits=uartBits(program.byte);
    requireState(main.frames.length===6);
    for(const [i,k] of [0,2,4,6,8,9].entries()){
      label(main.frames[i],"tx","TX "+bits[k]);
      for(const [j,bit] of bits.entries()){
        label(main.frames[i],"bit"+j,String(bit));
        if(other)label(other.frames[i],"value"+j,String(bit));
      }
      if(other){
        const [x,y]=point(other,i,"sample",12);
        near(x,42*k);near(y,bits[k]?-73:0);
      }
    }
  }else{
    const steps=program.kind==="crank"?4:3;
    requireState(main.frames.length===steps);
    for(let i=0;i<steps;i++)for(let k=0;k<=12;k++){
      const t=(i+k/12)/steps;
      let level:number;
      if(program.kind==="crank"){
        const s=slider(360*t,program.rodRatio??3);
        level=s.travel/82;
        const joint=main.frames[i].find(m=>m[1]==="joint");
        if(joint?.[0]!=="circle")throw new InvalidSimulation("Missing slider joint.");
        near(joint[2]+point(main,i,"slider",k)[0],s.x);
        near(point(main,i,"crank",k)[2],-360*t);
        near(point(main,i,"rod",k)[2],s.rodAngle);
      }else{
        level=t*t*(3-2*t);
        const s=arm(program,level);
        const load=point(main,i,"load",k);
        near(210+load[0],s.tip[0]);near(193+load[1],s.tip[1]);
        near(point(main,i,"upper",k)[2],-s.shoulder);
        near(point(main,i,"fore",k)[2],-s.shoulder-s.elbow);
      }
      if(other){
        const dot=point(other,i,"point",k);
        near(dot[0],400*t);near(115+dot[1],172-115*level);
      }
    }
  }
}
