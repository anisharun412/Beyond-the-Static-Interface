import {prepareStudio,type Mark,type Studio} from "@ls/catalog";
import {compileCue,drawingTime,sampleCue,sampleDrawing,sampleMotion} from "@ls/choreography";

type Bounds={x:number;y:number;w:number;h:number};
type Transform={pivot:number[];point:number[]};

// Retry only a rejected static label layout. Preserve content, drawing order,
// panel ownership and the entire animation. No resizing or clamping of data.
export function reviewArtwork(input:unknown){
  const initial=prepareStudio(input);
  if(!("error" in initial) || !/Separate overlapping text|Shorten or move the centered text/.test(initial.error))return initial;
  // These errors follow a successful strict schema parse in checkStudio.
  const copy=structuredClone(input) as Studio;
  for(const [i,frame] of copy.frames.entries()){
    const labels=frame.filter(m=>m[0]==="text");
    const moving=new Set(copy.tracks?.filter(t=>t.frame===i).flatMap(t=>"id" in t?[t.id]:t.members));
    const panels=frame.filter(m=>m[0]==="rect" || m[0]==="circle").reverse();
    const width=(m:typeof labels[number])=>Array.from(m[4]).reduce((n,ch)=>n+(ch.charCodeAt(0)>127?1:.56),0)*m[6];
    const placed:typeof labels=[];
    for(const label of labels.sort((a,b)=>Number(moving.has(b[1]))-Number(moving.has(a[1])))){
      const [,id,x,y]=label,w=width(label)/2,h=label[6]/2;
      const owner=(x:number,y:number)=>panels.findIndex(m=>m[0]==="rect"?
        x>=m[2] && x<=m[2]+m[4] && y>=m[3] && y<=m[3]+m[5]:Math.hypot(x-m[2],y-m[3])<=m[4]);
      const original=owner(x,y);
      const fits=(x:number,y:number)=>x>=w && x+w<=480 && y>=h && y+h<=240 &&
        !placed.some(m=>Math.abs(x-m[2])<w+width(m)/2+1 && Math.abs(y-m[3])<h+m[6]/2+1) &&
        owner(x,y)===original;
      if(!fits(x,y) && !moving.has(id)){
        const left=Math.max(w+1,Math.min(479-w,x)),top=Math.max(h+1,Math.min(239-h,y));
        search:for(let d=0;d<=32;d+=2){
          for(const [a,b] of [[left,top-d],[left,top+d],[left-d,top],[left+d,top]]){
            if(Math.hypot(x-a,y-b)>32 || !fits(a,b))continue;
            label[2]=a;label[3]=b;
            break search;
          }
        }
      }
      placed.push(label);
    }
  }
  const retried=prepareStudio(copy);
  return "error" in retried?initial:retried;
}

function bounds(mark:Mark):Bounds|undefined {
  switch(mark[0]){
    case "rect":return {x:mark[2]+mark[4]/2,y:mark[3]+mark[5]/2,w:mark[4],h:mark[5]};
    case "circle":return {x:mark[2],y:mark[3],w:2*mark[4],h:2*mark[4]};
    case "text":return {x:mark[2],y:mark[3],w:Array.from(mark[4]).length*mark[6]*.55,h:mark[6]};
    case "line":return {x:(mark[2]+mark[4])/2,y:(mark[3]+mark[5])/2,
      w:Math.abs(mark[2]-mark[4]),h:Math.abs(mark[3]-mark[5])};
  }
}

// Use the same order as the SVG player: child transformation about its
// own center first, then the parent's rigid motion about the local pivot.
function project(box:Bounds,child:number[],group:Transform|undefined,circle:boolean){
  const [tx,ty,rotation,zoom,alpha]=child;
  const [cx,cy]=group?.pivot??[0,0];
  const [dx,dy,angle,scale,opacity]=group?.point??[0,0,0,1,1];
  const a=angle*Math.PI/180,b=circle?0:a+rotation*Math.PI/180;
  const x=box.x+tx-cx,y=box.y+ty-cy;
  const c=Math.abs(Math.cos(b)),s=Math.abs(Math.sin(b));
  return {x:cx+dx+scale*(x*Math.cos(a)-y*Math.sin(a)),
    y:cy+dy+scale*(y*Math.cos(a)+x*Math.sin(a)),
    w:zoom*scale*(box.w*c+box.h*s),h:zoom*scale*(box.w*s+box.h*c),alpha:alpha*opacity};
}

// Detect changes to the depicted objects independent of the shared camera,
// caption changes, ink colors and draw order. A local rotation or a path
// change is evidence of action. A pan across identical geometry is not.
function motionEvidence(scene:Studio,i:number){
  const geometry=(frame:Mark[])=>frame.flatMap(m=>m[0]==="text" || m[1].startsWith("art-travel-")?[]:
    [JSON.stringify([m[0],...m.slice(2,m[0]==="path"?3:m[0]==="circle"?5:6)])]).sort();
  const before=geometry(scene.frames[i-1]),now=geometry(scene.frames[i]);
  if(!now.length || before.length!==now.length || now.some((m,k)=>m!==before[k]))return true;
  const objects=scene.frames[i].filter(m=>m[0]!=="text").map(m=>m[1]);
  return scene.tracks?.some(t=>{
    if(t.frame!==i)return false;
    const members="id" in t?[t.id]:t.members;
    if(!objects.some(id=>members.includes(id)))return false;
    const global=objects.length>1 && objects.every(id=>members.includes(id));
    return t.points.some(p=>p.some((n,k)=>n!==t.points[0][k] && (!global || k===2 || k===4)));
  });
}

// Bounded preflight for proposed artwork only. Check track samples and
// in-between positions as well as the shorter entrance transition.
export function drawingIssue(scene:Studio){
  for(const [i,frame] of scene.frames.entries()){
    const caption=scene.steps[i];
    if(i && /\b(?:moves|slides|travels|shifts) (?:to the )?(?:left|right|up|down)\b|\b(?:blocks|cuts|clears|interrupts) (?:the )?(?:beam|light path)\b/i.test(caption) &&
      !/\?|\b(?:if|would|could|might|unless|before|after|camera|viewport|previously)\b/i.test(caption) &&
      !motionEvidence(scene,i))
      return "Step "+(i+1)+" claims motion but the objects are unchanged. Animate the relevant part or describe a hold.";
    const tracks=scene.tracks?.filter(t=>t.frame===i)??[];
    const timing=compileCue({caption:scene.steps[i]});
    const times=new Set<number>();
    for(let k=0;k<=24;k++){
      if(tracks.length)times.add(k/24);
      if(i)times.add(k/24*1600/timing.duration);
    }
    for(const t of times){
      const groups=new Map<string,Transform>(),parts=new Map<string,number[]>();
      for(const track of tracks){
        const point=sampleMotion(track.points,t);
        if("id" in track)parts.set(track.id,point);
        else for(const id of track.members)groups.set(id,{pivot:track.pivot,point});
      }
      const labels=new Map<string,Bounds>();
      const time=drawingTime(frame,i,sampleCue(timing,t,false).art,t);
      for(const {mark,opacity,departing} of sampleDrawing(scene.frames[i-1]??[],frame,time)){
        const id=mark[1],box=bounds(mark);
        if(!box || opacity<.35 || departing)continue;
        const b=project(box,parts.get(id)??[0,0,0,1,1],groups.get(id),mark[0]==="circle");
        if(b.alpha<.35)continue;
        if((groups.has(id)||parts.has(id)) && (b.x-b.w/2<-.1 || b.y-b.h/2<-.1 || b.x+b.w/2>480.1 || b.y+b.h/2>240.1))
          return "Step "+(i+1)+", "+id+" moves outside the drawing. Shorten the motion or move the pivot inward.";
        if(mark[0]!=="text")continue;
        for(const [key,other] of labels){
          if(Math.abs(other.x-b.x)<.44*(other.w+b.w) && Math.abs(other.y-b.y)<.45*(other.h+b.h))
            return "Step "+(i+1)+", labels "+key+" and "+id+" collide during motion. Separate their paths or keep labels fixed.";
        }
        labels.set(id,b);
      }
    }
  }
}
