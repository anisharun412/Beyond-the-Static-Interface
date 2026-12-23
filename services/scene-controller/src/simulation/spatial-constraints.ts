type Box=[number,number,number,number];
type Paint={parts:{stroke?:number;start:{verb:string;values:number[]}[]}[]};
type Body=Paint & {id:string;label?:string;boxes:Box[];centers?:number[][];turn?:unknown};

// Curved contours use bounded subdivision in the same local space as
// cable attachments. Invisible padding in an actor box has no contact.
export function walkPaint(actor:Paint,visit:(x:number,y:number,u:number,v:number,stroke:number)=>void){
  for(const part of actor.parts){
    let x=0,y=0,sx=0,sy=0,started=false;
    const line=(u:number,v:number)=>{
      visit(x,y,u,v,part.stroke??0);
      x=u;y=v;
    };
    for(const {verb,values:p} of part.start){
      if(verb==="M"){
        if(started && !part.stroke)line(sx,sy);
        started=true;
        sx=x=p[0];sy=y=p[1];
      }else if(verb==="Z")line(sx,sy);
      else if(verb==="L")line(p[0],p[1]);
      else {
        const a=x,b=y;
        // Bounded subdivision in the 100-unit local drawing space.
        for(let j=1;j<=64;j++){
          const t=j/64,s=1-t;
          const coord=(start:number,k:number)=>verb==="Q"?
            s*s*start+2*s*t*p[k]+t*t*p[k+2]:
            s*s*s*start+3*s*s*t*p[k]+3*s*t*t*p[k+2]+t*t*t*p[k+4];
          line(coord(a,0),coord(b,1));
        }
      }
    }
    if(!part.stroke)line(sx,sy);
  }
}

// A fixed horizontal support makes contact invariant under the player's
// smooth interpolation. Fit its span to all cue positions without moving
// or rescaling the traveller. Treat actual tyre and hull bottoms alike.
export function groundRider(rider:Body,surface:Body){
  const fail=()=>{throw Error("No horizontal support");};
  const [x,y,w,h]=surface.boxes[0];
  let left=0,right=0,height=Infinity;
  for(const part of surface.parts){
    if(part.stroke)continue;
    let top=Infinity,base=-Infinity,l=0,r=0;
    walkPaint({parts:[part]},(a,b,c,d)=>{
      if(Math.min(b,d)<top){top=Math.min(b,d);l=r=0;}
      base=Math.max(base,b,d);
      if(b===top && b===d && Math.abs(c-a)>r-l){l=Math.min(a,c);r=Math.max(a,c);}
    });
    if(base>top && r-l>=50 && (r-l>right-left || r-l===right-left && top<height)){
      left=l;right=r;height=top;
    }
  }
  let bottom=-Infinity,top=Infinity,min=100,max=0;
  walkPaint(rider,(a,b,c,d,stroke)=>{
    if(stroke)return;
    bottom=Math.max(bottom,b,d);
    top=Math.min(top,b,d);
    min=Math.min(min,a,c);max=Math.max(max,a,c);
  });
  if(!Number.isFinite(height) || bottom<=top || min>=max || new Set(rider.boxes.map(b=>b[0])).size<2)fail();
  const lo=Math.min(x+w*left/100,...rider.boxes.map(b=>b[0]+min*b[2]/100));
  const hi=Math.max(x+w*right/100,...rider.boxes.map(b=>b[0]+max*b[2]/100));
  const width=(hi-lo)*100/(right-left);
  if(width>w*2.5)fail();
  for(const box of surface.boxes){
    box[0]=lo-width*left/100;
    box[2]=width;
  }
  const floor=y+h*height/100;
  for(const box of rider.boxes)box[1]=floor-box[3]*bottom/100;
  return floor;
}

const port=/\b(?:outlet|exit|discharge port|discharge duct|discharge pipe|nozzle)\b/i;
const name=(a:Body)=>(a.id+" "+(a.label??"")).replace(/([a-z])([A-Z])/g,"$1 $2").replace(/[_-]/g," ");
const moving=(a:Body)=>!!a.centers;
const blocked=/\b(?:no|not|never|cannot|without|before|towards?|approaches?|blocked|closed|away from|doesn't|hasn't|can't|short of)\b/i;
function arrival(line:string){
  const end=line.split(/\b(?:then|finally|afterwards)\b|[;.!?]/i).filter(x=>x.trim()).at(-1)??"";
  const match=port.exec(end);
  if(!match || blocked.test(end))return false;
  const prefix=end.slice(0,match.index);
  return /\b(?:reach(?:es)?|enters?|arrives? at|exits?|leaves?|through|into|via|at|to|out of)\s+(?:(?:the|an?|its|fixed|stationary|discharge|pump|side|upper|lower|open|tangential|marked|blue)\s+)*$/i.test(prefix) ||
    /^\s*(?:the\s+)?(?:outlet|nozzle|discharge port)\s+(?:reached|discharges?|releases?|receives?)\b/i.test(end);
}

// Find a point on the painted port. Intersect a horizontal scanline
// with one filled contour at a time, respecting holes and inset paths.
function portPoint(actor:Body,box:Box){
  let span=0,px=0,py=0;
  for(const part of actor.parts){
    if(part.stroke)continue;
    for(const y of [50,25,75,10,90]){
      const hits:number[]=[];
      walkPaint({parts:[part]},(a,b,c,d)=>{
        if((b<=y && d>y) || (b>y && d<=y))hits.push(a+(c-a)*(y-b)/(d-b));
      });
      hits.sort((a,b)=>a-b);
      for(let j=1;j<hits.length;j+=2){
        const width=hits[j]-hits[j-1];
        if(width>span){span=width;px=(hits[j]+hits[j-1])/2;py=y;}
      }
    }
  }
  if(!span)throw Error("Ambiguous arrival");
  return [box[0]+box[2]*px/100,box[1]+box[3]*py/100];
}

// Only repair unambiguous endpoint claims. An intermediate waypoint
// needs its own cue. Never select an arbitrary port or an arbitrary mover.
export function resolveArrivals(actors:Body[],steps:string[],prompt:string,discharge=false){
  const required=/\b(?:impeller|rotor|turbine|fan)\b/i.test(prompt) &&
    /\b(?:to|towards?|through|into)\s+(?:(?:the|an?|its)\s+)?(?:outlet|discharge port|nozzle)\b/i.test(prompt) &&
    !blocked.test(prompt.replace(/\btowards?\b/gi,""));
  const movers=actors.filter(moving);
  const arrivals=steps.map(arrival);
  if(!required && !movers.length)return;
  if(required && !arrivals.at(-1))throw Error("Missing arrival");
  const ports=actors.filter(a=>!moving(a) && !a.turn && port.test(name(a)));
  const named=movers.filter(a=>/\b(?:marker|parcel|drop|tracer|droplet|particle)\b/i.test(name(a)));
  const tracer=named.length===1?named[0]:movers.length===1?movers[0]:undefined;
  if(arrivals.some(Boolean) && (!tracer || ports.length!==1))throw Error("Ambiguous arrival");
  for(const [i,line] of steps.entries()){
    // Also recognize explicit arrivals at arbitrary named fixed actors.
    // Avoid turning an unrelated moving body into a marker.
    const claim=/\b(?:tracer|particle|droplet|parcel|marker)\s+(?:reaches|enters|arrives at)\s+(?:the\s+)?([a-z][\w -]*?)[.!]?\s*$/i.exec(line);
    if(!arrivals[i] && (!claim || blocked.test(line)))continue;
    // A rim is a boundary of the rotating assembly, not a second
    // stationary destination. Only the relative cutaway defines its
    // radius and cue. Never reinterpret an arbitrary free-layout actor.
    const destination=claim?.[1].trim().toLowerCase()??"";
    if(discharge && !arrivals[i] && /^(?:(?:outer|impeller|rotor|wheel) )*rim$/.test(destination)){
      if(i!==2 || !tracer)throw Error("Wrong discharge cue");
      const rotor=actors.find(a=>a.id==="rotor")!;
      const [cx,cy]=center(rotor.boxes[i]),[x,y]=center(tracer.boxes[i]);
      if(Math.abs(Math.hypot(x-cx,y-cy)-rotor.boxes[i][2]/2)>.01)throw Error("Wrong discharge cue");
      continue;
    }
    const intake=discharge && !arrivals[i] &&
      /^(?:(?:central|impeller|rotor|air|water) )*(?:inlet|intake|eye)$/.test(destination);
    if(intake && i!==0)throw Error("Wrong discharge cue");
    const targets=arrivals[i]?ports:intake?actors.filter(a=>a.id==="inlet"):actors.filter(a=>!moving(a) && !a.turn &&
      [a.label,a.id].some(s=>s?.toLowerCase()===claim![1].toLowerCase()));
    if(!tracer || targets.length!==1)throw Error("Ambiguous arrival");
    if(/\b(?:reach(?:es)?|arrives? at|stops? at|hits?)\b.*\b(?:rim|wall|tip|edge)\b.*\b(?:then|and|before)\b/i.test(line))
      throw Error("Multiple arrivals");
    const target=targets[0];
    const [x,y]=portPoint(target,target.boxes[i]);
    const box=tracer.boxes[i];
    const [mx,my]=portPoint(tracer,box);
    box[0]+=x-mx;
    box[1]+=y-my;
  }
}

type Point=[number,number];
type Edge=[number,number,number,number];
function contours(actor:Body){
  const [x,y,w,h]=actor.boxes[0];
  return actor.parts.filter(p=>!p.stroke).map(part=>{
    const edges:Edge[]=[];
    walkPaint({parts:[part]},(a,b,c,d)=>edges.push([x+a*w/100,y+b*h/100,x+c*w/100,y+d*h/100]));
    return edges;
  });
}

// Clip the entire straight tween to the union of the painted fills.
// Project edges onto the travel line. Nonzero winding handles holes
// within a path without cancelling a separate overlapping layer.
function covered([x,y]:Point,[u,v]:Point,paint:Edge[][]){
  let dx=u-x,dy=v-y;
  if(!dx && !dy)dx=.00001;
  const scale=dx*dx+dy*dy;
  const intervals:Point[]=[];
  for(const edges of paint){
    const crossings:Point[]=[];
    for(const [a,b,c,d] of edges){
      const left=dx*(b-y)-dy*(a-x),right=dx*(d-y)-dy*(c-x);
      if((left>0)===(right>0))continue;
      const s=left/(left-right);
      crossings.push([((a-x+s*(c-a))*dx+(b-y+s*(d-b))*dy)/scale,right>0?1:-1]);
    }
    let winding=0,start=0;
    for(const [t,sign] of crossings.sort((a,b)=>a[0]-b[0])){
      if(!winding)start=t;
      winding+=sign;
      if(!winding)intervals.push([start,t]);
    }
  }
  let reach=0;
  for(const [a,b] of intervals.sort((a,b)=>a[0]-b[0])){
    if(a>reach+1e-8)return false;
    reach=Math.max(reach,b);
    if(reach>=1-1e-8)return true;
  }
  return false;
}

const between=([x,y]:Point,[u,v]:Point,t:number):Point=>[x+(u-x)*t,y+(v-y)*t];
const center=([x,y,w,h]:Box):Point=>[x+w/2,y+h/2];

// A local mount can sit in the transparent inset of an otherwise
// valid post. Link it to the nearest filled contour behind the paint.
export function hingeBracket(post:Body,pivot:Point){
  return nearestFill(contours(post),pivot,2);
}

function nearestFill(paint:Edge[][],pivot:Point,tolerance:number){
  if(covered(pivot,pivot,paint))return;
  const [x,y]=pivot;
  let distance=Infinity,nearest:Point|undefined;
  for(const edges of paint)for(const [a,b,c,d] of edges){
    const dx=c-a,dy=d-b;
    if(!dx && !dy)continue;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    const u=a+t*dx,v=b+t*dy;
    const gap=Math.hypot(x-u,y-v);
    if(gap<distance){distance=gap;nearest=[u,v];}
  }
  if(nearest && distance>tolerance)return nearest;
}

// Resolve each rigid link endpoint once in local coordinates. It then
// follows its host through translation and scaling without changing sides.
export function jointAnchor(body:Body,anchor:Point):Point{
  const [x,y,w,h]=body.boxes[0];
  const target:Point=[x+w*anchor[0]/100,y+h*anchor[1]/100];
  const point=nearestFill(contours(body),target,.01);
  if(!point)return anchor;
  return [(point[0]-x)*100/w,(point[1]-y)*100/h];
}

// Choose a material layer once, before resizing changes which edge is
// closest. Reprojecting onto all layers on each cue can swap the host.
export function anchorLayer(body:Body,anchor:Point){
  const [x,y,w,h]=body.boxes[0];
  const target:Point=[x+w*anchor[0]/100,y+h*anchor[1]/100];
  let layer=-1,best=Infinity;
  for(const [index,part] of body.parts.entries()){
    if(part.stroke)continue;
    const paint=contours({...body,parts:[part]});
    const point=nearestFill(paint,target,0);
    if(!point && !covered(target,target,paint))continue;
    const distance=point?Math.hypot(point[0]-target[0],point[1]-target[1]):0;
    if(distance<best){layer=index;best=distance;}
  }
  return layer;
}

// Only the declared fixed support is a continuous load-bearing part.
// Bridge gaps between distinct filled bands along its central axis,
// preserving holes in a single contour and ignoring isolated trim.
export function supportBraces(post:Body,bed?:Body){
  const [x,,w]=post.boxes[0];
  const mid=x+w/2;
  const bands:Point[]=[];
  for(const edges of contours(post)){
    let top=Infinity,bottom=-Infinity;
    for(const [a,b,c,d] of edges){
      if((a<mid)===(c<mid))continue;
      const v=b+(mid-a)*(d-b)/(c-a);
      top=Math.min(top,v);bottom=Math.max(bottom,v);
    }
    if(bottom>top)bands.push([top,bottom]);
  }
  const gaps:{x:number;top:number;bottom:number;width:number}[]=[];
  let base=-Infinity;
  for(const [top,bottom] of bands.sort((a,b)=>a[0]-b[0])){
    if(Number.isFinite(base) && top-base>.5)
      gaps.push({x:mid,top:base,bottom:top,width:Math.min(12,Math.max(1,w*.42))});
    base=Math.max(base,bottom);
  }
  // In a conveyor side elevation the mounting post is behind the rider.
  // Extend its foot to the fixed frame at the bed. Never bridge open water.
  if(bed && Number.isFinite(base)){
    const [left,top,width]=bed.boxes[0];
    if(mid>=left && mid<=left+width && top>base+.5)
      gaps.push({x:mid,top:base,bottom:top,width:Math.min(12,Math.max(1,w*.42))});
  }
  return gaps;
}

// Only the explicit chamber + discharge + centred position marker
// contract implies containment. An arbitrary illustration may show
// external travel. Do not move a labelled blade tip or a bearing.
export function constrainFlow(actors:Body[],steps:string[],markerIds:Map<string,number>){
  const chamber=actors.find(a=>a.id==="casing"),exit=actors.find(a=>a.id==="outlet");
  const marker=actors.find(a=>a.id==="tracer");
  if(!chamber || !exit || !marker || !arrival(steps.at(-1)!))return;
  if(!markerIds.has(marker.id) || chamber.turn || chamber.centers || exit.turn || exit.centers)
    throw Error("Invalid flow geometry");
  const inside=contours(chamber),port=contours(exit);
  if(!inside.length || !port.length)throw Error("Invalid flow geometry");
  const points=marker.boxes.map(center);
  const end=points.length-1,last=points[end];
  const origin=center(chamber.boxes[0]);
  const paths=inside.concat(port);
  const set=(i:number,p:Point)=>{
    const b=marker.boxes[i];
    b[0]=p[0]-b[2]/2;b[1]=p[1]-b[3]/2;
    points[i]=p;
  };
  const movable=(i:number)=>i>0 && !/\b(?:tip|blade end|hub|eye|axis|shaft|inlet)\b/i.test(steps[i]) &&
    !/\b(?:reaches|enters|arrives at)\s+(?:the\s+)?(?:(?:outer|impeller|rotor|wheel) )*rim\b/i.test(steps[i]);
  if(!covered(last,last,port))throw Error("Invalid flow geometry");
  // Small overshoots from local-to-world conversion may be projected
  // inward. A disconnected passage or an impossible earlier leg fails.
  for(let i=0;i<end;i++){
    const p=points[i];
    if(movable(i) && !covered(p,p,inside)){
      for(const f of [.02,.05,.1,.16]){
        const q=between(p,origin,f);
        if(covered(q,q,inside)){set(i,q);break;}
      }
    }
    if(i===end-1 && movable(i))continue;
    if(!covered(points[Math.max(0,i-1)],points[i],paths))throw Error("Broken trajectory");
  }
  const valid=(q:Point)=>covered(points[end-2],q,paths) && covered(q,last,paths);
  if(!valid(points[end-1])){
    if(!movable(end-1))throw Error("Broken trajectory");
    // Keep a rim waypoint on the chamber side of a shared mouth.
    // Search across the port as well as along the radial direction
    // so a tangential discharge can meet an eccentric casing.
    const [x,y,w,h]=exit.boxes[0];
    const candidates:Point[]=[];
    for(const a of [.5,.1,.9,.25,.75])for(const b of [.5,.1,.9,.25,.75]){
      const q:Point=[x+a*w,y+b*h];
      if(covered(q,q,inside) && covered(q,q,port))candidates.push(q);
    }
    const distance=([u,v]:Point)=>Math.hypot(points[end-1][0]-u,points[end-1][1]-v);
    const mouth=candidates.sort((a,b)=>distance(a)-distance(b)).find(valid);
    if(!mouth)throw Error("Broken trajectory");
    set(end-1,mouth);
  }
  return marker;
}
