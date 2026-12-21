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
export function resolveArrivals(actors:Body[],steps:string[],prompt:string){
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
    const targets=arrivals[i]?ports:actors.filter(a=>!moving(a) && !a.turn &&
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
