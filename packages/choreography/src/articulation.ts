// Catalog paths are absolute M/L/H/V/Q/C/Z in a 100-unit local frame.
// Every curve is inside its control polygon. Sweep those points and the
// round stroke, including inherited movement, over the whole timeline.
type Disk={x:number;y:number;r:number};
type Member={id:string;parent?:string;path?:string;motion?:string};
export type Joint={x:number;y:number;travel:number};
const amplitudes={press:.15,lift:-.18,pulse:.12,swing:22};

function controls(path:string):Disk[]{
  const points:Disk[]=[];
  const tokens=path.match(/[A-Z]|(?:\d+(?:\.\d*)?|\.\d+)/g)??[];
  let command="",x=0,y=0;
  for(let i=0;i<tokens.length;){
    if(/^[A-Z]$/.test(tokens[i]))command=tokens[i++];
    if(command==="Z"){command="";continue;}
    if(!["M","L","H","V","C","Q"].includes(command))throw Error("Invalid drawing command");
    if(command!=="V")x=Number(tokens[i++]);
    if(command!=="H")y=Number(tokens[i++]);
    if(!Number.isFinite(x+y))throw Error("Invalid drawing coordinate");
    points.push({x,y,r:1});
  }
  return points;
}

function bounds(points:Disk[]){
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const {x,y,r} of points){
    left=Math.min(left,x-r);right=Math.max(right,x+r);
    top=Math.min(top,y-r);bottom=Math.max(bottom,y+r);
  }
  return {left,right,top,bottom};
}

// A spin sweeps a disk. A swing sweeps a short arc enclosed by the disk
// on the chord between its two extremes. Translation and scale are linear
// in their easing coefficient, so their two extrema suffice for the hull.
function sweep(points:Disk[],joint:Joint,motion?:string){
  const {x,y,travel}=joint;
  if(motion==="spin" || motion==="reverse"){
    let radius=0;
    for(const p of points)radius=Math.max(radius,Math.hypot(p.x-x,p.y-y)+p.r);
    return [{x,y,r:radius}];
  }
  if(motion==="swing"){
    const angle=amplitudes.swing*Math.PI/180;
    return points.map(p=>({x:x+(p.x-x)*Math.cos(angle),y:y+(p.y-y)*Math.cos(angle),
      r:p.r+Math.hypot(p.x-x,p.y-y)*Math.sin(angle)}));
  }
  if(motion==="pulse"){
    const k=1+amplitudes.pulse;
    return points.concat(points.map(p=>({x:x+k*(p.x-x),y:y+k*(p.y-y),r:k*p.r})));
  }
  return travel?points.concat(points.map(p=>({...p,y:p.y+travel}))):points;
}

export function articulate(parts:readonly Member[]){
  const joints=new Map<string,Joint>();
  const children=new Map<string|undefined,Disk[]>();
  // The catalog requires parent-before-child order. Process children first
  // without changing paint or timing order. The parent shape is the pivot,
  // even if one of its attached parts extends much farther to one side.
  for(let i=parts.length-1;i>=0;i--){
    const p=parts[i];
    if(!p.path)continue;
    const own=controls(p.path),b=bounds(own);
    const joint={x:(b.left+b.right)/2,y:(b.top+b.bottom)/2,
      travel:(b.bottom-b.top-2)*(p.motion==="press" || p.motion==="lift"?amplitudes[p.motion]:0)};
    joints.set(p.id,joint);
    const points=own.concat(children.get(p.id)??[]);
    const siblings=children.get(p.parent)??[];
    children.set(p.parent,siblings.concat(sweep(points,joint,p.motion)));
  }
  const b=bounds(children.get(undefined)??[]);
  const left=Math.min(-10,b.left-2),top=Math.min(-10,b.top-2);
  const width=Math.max(110,b.right+2)-left,height=Math.max(110,b.bottom+2)-top;
  return {joints,viewBox:[left,top,width,height].join(" ")};
}

// Both the SVG player and the off-screen critic sample this same joint.
export function transformAt(joint:Joint,motion:string,turn:number,cycle:number,envelope:number){
  const {x,y,travel}=joint;
  if(motion==="press" || motion==="lift"){
    const dy=travel*envelope;
    return {transform:"translate(0 "+dy+")",matrix:[1,0,0,1,0,dy] as const};
  }
  if(motion==="pulse"){
    const k=1+amplitudes.pulse;
    return {transform:"translate("+x+" "+y+") scale("+k+") translate("+(-x)+" "+(-y)+")",
      matrix:[k,0,0,k,x*(1-k),y*(1-k)] as const};
  }
  const angle=motion==="swing"?cycle*amplitudes.swing:motion==="spin"?360*turn:motion==="reverse"?-360*turn:0;
  if(!angle)return;
  const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
  return {transform:"rotate("+angle+" "+x+" "+y+")",matrix:[c,s,-s,c,x-c*x+s*y,y-s*x-c*y] as const};
}
