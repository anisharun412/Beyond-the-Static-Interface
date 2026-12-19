import type {Collection,Program} from "@ls/simulation";
import {runCollection,runTcp,uartBits,uartPhases} from "@ls/simulation";
import {dark,drawing,grid,ink,move,muted,panel,pen,warm} from "./art.ts";

export function collectionViews(p:Collection,accent:string){
  const stack=p.kind==="stack",states=runCollection(p);
  const span=p.capacity??Math.max(3,...states.map(s=>s.items.length));
  const scene=drawing(stack?"Stack · last in, first out":"Queue · first in, first out",states.map(s=>s.caption));
  const meter=drawing("Occupancy",states.map(s=>"After "+s.step+(s.step===1?" operation":" operations")+", size is "+s.items.length+
    (p.capacity?" with "+(p.capacity-s.items.length)+" free.":".")),"#101e35");
  for(const [i,state] of states.entries()){
    const a=pen(scene.frames[i]),size=state.items.length;
    a.text("mode",75,19,"SIMULATION",muted,11);
    a.value("op",238,19,"Operations",i,ink,12);
    a.value("size",401,19,"Size",size,accent,14);
    a.line("rule",26,34,454,34);
    a.value("action",145,216,"Action",state.action,ink,14);
    a.value("result",357,216,"Result",state.blocked?"blocked":state.result?.value??(i?"added":"ready"),warm,14);
    const stride=stack?152/span:420/span;
    for(let j=0;j<span;j++){
      const x=stack?170:30+(j+.5)*stride,y=stack?196-(j+.5)*stride:115;
      const w=stack?144:stride-6,h=stack?stride-3:61;
      if(p.capacity)a.rect("slot"+j,x-w/2,y-h/2,w,h,panel);
      else if(stack)a.line("rule"+j,96,y+h/2,244,y+h/2);
      else a.line("rule"+j,x-w/2,150,x+w/2,150);
      const item=state.items[j];
      if(!item)continue;
      const active=stack?j===size-1:j===0;
      a.rect(item.id,x-w/2,y-h/2,w,h,active?accent:"#46659b");
      a.text(item.id+"v",x,y,item.value,active?dark:ink,Math.min(18,h-3,(w-5)/(item.value.length*.62)));
      if(item.id==="item"+i)move(scene,i,{members:[item.id,item.id+"v"],pivot:[x,y]},
        t=>[0,Math.max(0,1-4*t)*Math.min(8,h/3),0,1-.1*Math.max(0,1-4*t)]);
    }
    if(stack){
      const y=196-(Math.max(size,1)-.5)*stride;
      a.path("bracket","M90 45 V199 H250 V45",muted,2);
      a.line("pointer",64,y,82,y,warm,2);
      a.dot("tip",82,y,3,warm);
      a.text("edge",37,y,size?"TOP":"EMPTY",warm,12);
      // Keep the exit lane level with the original tile for tall stacks.
      // A diagonal shortcut could cut through the next item's label.
      const tray=Math.max(75,Math.min(169,196-(size+.5)*stride));
      a.rect("returnTray",294,tray-26,140,52,panel,9);
      a.text("returnTitle",364,43,"RETURN VALUE",muted,11);
      if(state.result && state.action==="pop"){
        // Carry the original identity out of the stack into the return tray.
        a.rect(state.result.id,307,tray-20,114,40,warm);
        a.text(state.result.id+"v",364,tray,state.result.value,dark,17);
      }else{
        a.text("trayStatus",364,tray,state.result?.value??"—",ink,17);
      }
    }else{
      a.text("edge",66,63,"OUT",warm,12);
      a.text("tail",414,63,"IN",accent,12);
      a.path("arrow","M437 169 H43 L52 162 M43 169 L52 176",muted);
      a.text("flow",240,188,"Oldest leaves first",muted,11);
    }
    const m=pen(meter.frames[i]);
    m.text("role",240,35,p.capacity?(stack?"BOUNDED STACK":"BOUNDED QUEUE"):"CURRENT SIZE",muted,12);
    m.text("number",240,87,String(size),accent,44);
    if(p.capacity){
      for(let j=0;j<span;j++)m.rect("cell"+j,40+j*400/span,130,400/span-5,32,j<size?accent:grid);
      m.value("free",145,197,"Free",span-size,ink,16);
      m.value("limit",335,197,"Capacity",span,muted,16);
    }else{
      m.value("actions",240,157,"Operations",i,ink,17);
      m.text("note",240,194,"Size counts stored items",muted,13);
    }
  }
  return p.paired?[scene,meter]:[scene];
}

export function tcpViews(p:Extract<Program,{kind:"tcp"}>,accent:string){
  const states=runTcp(p);
  const scene=drawing("TCP · sliding send window",states.map(s=>s.caption));
  const x=(seq:number)=>32+416*(seq-p.start)/(p.ack+p.window-p.start);
  const meter=drawing("Window budget",states.map(s=>s.flight+" in flight + "+s.available+" available = "+p.window+" bytes."));
  for(const [i,s] of states.entries()){
    const a=pen(scene.frames[i]),m=pen(meter.frames[i]);
    a.text("mode",100,23,"SIMULATION  /  BYTES",muted,11);
    a.value("window",369,23,"Window",p.window,ink,13);
    a.text("interval",240,62,"["+s.left+", "+s.right+")",ink,21);
    a.rect("rail",32,97,416,43,panel);
    a.rect("windowBar",x(s.left),97,x(s.right)-x(s.left),43,accent);
    if(s.flight)a.rect("sent",x(s.left),97,Math.max(.02,x(s.cursor)-x(s.left)),43,warm);
    a.line("cursor",x(s.cursor),88,x(s.cursor),150,ink,2);
    a.value("next",240,168,"Next byte",s.cursor,ink,14);
    for(const b of [a,m]){
      b.value("flight",123,210,"In flight",s.flight,warm,14);
      b.value("free",350,210,"Available",s.available,accent,14);
    }
    m.value("base",240,45,"First unacknowledged",s.left,ink,17);
    m.rect("budget",40,88,400,44,accent);
    if(s.flight)m.rect("used",40,88,Math.max(.02,400*s.flight/p.window),44,warm);
    m.value("total",240,159,"Window",p.window,muted,14);
  }
  return p.paired?[scene,meter]:[scene];
}

export function uartViews(p:Extract<Program,{kind:"uart"}>,accent:string){
  const bits=uartBits(p.byte),hex="0x"+p.byte.toString(16).toUpperCase().padStart(2,"0");
  const phases=uartPhases;
  const captions=phases.map(k=>!k?"The idle line falls to 0 for the start bit. Send "+hex+" as 8 data bits, no parity, one stop bit.":
    k===9?"The stop bit holds the line high. The receiver has all eight data bits.":
    "Shift out D"+(k-2)+" then D"+(k-1)+": "+bits[k-1]+" then "+bits[k]+". The least significant bit goes first.");
  const scene=drawing("UART · "+hex+" in 8N1",captions);
  const scope=drawing("Logic analyzer · TX",phases.map(k=>"The line is "+(bits[k]?"high":"low")+" at the end of bit interval "+(k+1)+"."));
  for(const [i,k] of phases.entries()){
    const a=pen(scene.frames[i]),b=pen(scope.frames[i]);
    a.text("mode",240,35,"SIMULATION  /  SHIFT REGISTER",muted,12);
    a.value("sent",240,195,"Data bits sent",Math.min(k,8),accent,16);
    a.value("tx",240,76,"TX",bits[k],warm,18);
    let path="M14 76 H30";
    for(const [j,bit] of bits.entries()){
      const label=j===0?"Start":j===9?"Stop":"D"+(j-1);
      const x=51+42*j;
      a.rect("cell"+j,x-19,99,38,44,j===k?warm:j<k?grid:panel);
      a.text("bit"+j,x,121,String(bit),j===k?dark:ink,17);
      a.text("label"+j,x,158,label,muted,10);
      b.text("label"+j,x,44,label,j===k?warm:muted,11);
      b.text("value"+j,x,189,String(bit),j===k?warm:ink,13);
      b.line("tick"+j,x-21,62,x-21,165);
      path+=" V"+(bit?76:149)+" H"+(x+21);
    }
    b.path("signal",path,accent,3);
    b.line("playhead",51,60,51,167,warm,2);
    b.dot("sample",51,149,5,warm);
    // Advance along the digital signal, including vertical bit transitions.
    // A direct tween between bit centers would imply analog intermediate data.
    const previous=phases[i-1]??0;
    const position=(t:number)=>{
      const u=previous+(k-previous)*t;
      const j=Math.min(k,Math.floor(u+.5));
      const edge=Math.floor(u)+.5;
      const near=Math.abs(u-edge)<=(k-previous)/12+.0001 && u<=edge;
      return [(near?edge:u)*42,bits[j]?-73:0];
    };
    move(scope,i,{id:"sample"},position);
    move(scope,i,{id:"playhead"},t=>[position(t)[0],0]);
    b.text("units",240,218,"Time in bit intervals",muted,12);
  }
  return p.paired===false?[scene]:[scene,scope];
}
