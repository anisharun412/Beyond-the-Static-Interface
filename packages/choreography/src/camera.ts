type Point={x:number;y:number};
type Shot={camera?:"wide"|"push"|"track"|"pull";focus?:string;routes?:readonly {from:string;to:string}[]};
type Board={points:Map<string,Point>;size:number;cell:number;labelHeight:number;w:number;h:number};
type Lens={x:number;y:number;zoom:number};

const wide={x:0,y:0,zoom:1};
const ease=(v:number)=>v*v*(3-2*v);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

// Work in board space. The camera moves the whole world, including hit
// targets. Fit the complete cast, even at the nearest point of a push.
export function frameShot(cue:Shot,board:Board,transfers:readonly number[]):Lens{
  const {points,size,cell,labelHeight,w,h}=board;
  if(!cue.camera || cue.camera==="wide" || cue.camera==="pull" || !points.size)return wide;
  let target=cue.focus && points.get(cue.focus);
  if(cue.camera==="track" && cue.routes?.length){
    // Track the centroid of all couriers. Unstarted routes stay at their
    // sources and finished ones at their destinations, so cuts between
    // unrelated transfers cannot teleport the lens.
    const center={x:0,y:0};
    for(const [i,route] of cue.routes.entries()){
      const a=points.get(route.from)!,b=points.get(route.to)!;
      const p=ease(transfers[i]??1);
      center.x+=mix(a.x,b.x,p)/cue.routes.length;
      center.y+=mix(a.y,b.y,p)/cue.routes.length;
    }
    target=center;
  }
  if(!target)return wide;
  const cast=[...points.values()];
  const xPad=Math.max(size,Math.min(cell-8,164))/2+7;
  const l=Math.min(...cast.map(p=>p.x))-xPad,r=Math.max(...cast.map(p=>p.x))+xPad;
  const t=Math.min(...cast.map(p=>p.y))-size/2-7,b=Math.max(...cast.map(p=>p.y))+size/2+labelHeight+9;
  const zoom=Math.max(1,Math.min(cue.camera==="push"?1.57:1.29,w/(r-l),h/(b-t)));
  const pan=(extent:number,point:number,min:number,max:number)=>{
    const lo=Math.max(extent*(1-zoom),-zoom*min),hi=Math.min(0,extent-zoom*max);
    // Spare room is shared between the subject and the rest of the cast.
    // A tight fit can invert the bounds by a fraction of a pixel.
    return lo>hi?(lo+hi)/2:mix(hi,lo,Math.min(1,Math.max(0,point/extent)));
  };
  return {zoom,x:pan(w,target.x,l,r),y:pan(h,target.y,t,b)};
}

export function cameraAt(previous:Lens|undefined,next:Lens,progress:number,reduced:boolean){
  if(reduced)return wide;
  const start=previous??wide,t=ease(progress);
  return {x:mix(start.x,next.x,t),y:mix(start.y,next.y,t),zoom:mix(start.zoom,next.zoom,t)};
}

// A replacement drawing settles with the last incoming item. Independent
// transformations without a transfer follow the cue's own motion clock.
export function arrival(cue:Shot,id:string,progress:readonly number[],level:number){
  const incoming=(cue.routes??[]).flatMap((r,i)=>r.to===id?[progress[i]]:[]);
  return incoming.length?ease(Math.max(0,(Math.min(...incoming)-.75)*4)):ease(level);
}
