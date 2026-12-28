// Runs in the WebView and in the independent Edge playback test. Measure
// rendered paths after all actor and camera transforms, without plan data.
// Independent cross-sections of the visible filled silhouette. At four
// times the inset, a round end is roughly twice as wide. A wedge is
// four times as wide and a rectangle stays the same width.
export function inspectProfile(i){
  const prefix="cue-"+i+"-";
  const groups=new Map();
  for(const mark of document.querySelectorAll('[data-region^="'+prefix+'art-"]')){
    const id=/^(.*)_(?:p\d+|f-[A-Za-z0-9]+)$/.exec(mark.dataset.region.slice(prefix.length))?.[1];
    const el=mark.querySelector("path");
    if(!id || !el || getComputedStyle(el).fill==="none")continue;
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(el);
  }
  const results=[];
  for(const [id,layers] of groups){
    const root=layers[0].closest("[data-region]").parentElement.getScreenCTM();
    const outlines=layers.map(el=>{
      const matrix=root.inverse().multiply(el.getScreenCTM()),length=el.getTotalLength();
      return Array.from({length:513},(_,k)=>el.getPointAtLength(length*k/512).matrixTransform(matrix));
    });
    const points=outlines.flat(),y=Math.max(...points.map(p=>p.y));
    const span=xs=>Math.max(...xs)-Math.min(...xs);
    const width=span(points.map(p=>p.x));
    if(width<2 || width>span(points.map(p=>p.y))*2)continue;
    const cut=depth=>{
      const xs=[],v=y-depth;
      for(const line of outlines)for(let k=1;k<line.length;k++){
        const a=line[k-1],b=line[k];
        if((a.y>v)!==(b.y>v))xs.push(a.x+(v-a.y)*(b.x-a.x)/(b.y-a.y));
      }
      return span(xs);
    };
    const ratio=cut(width*.1)/cut(width*.025);
    const x=points.reduce((a,b)=>a.y>b.y?a:b).x;
    const supports=[];
    for(const [key,stock] of groups){
      if(key===id)continue;
      const p=stock[0],m=p.getScreenCTM().inverse().multiply(root);
      const hit=dy=>points.some(v=>p.isPointInFill(new DOMPoint(v.x,v.y+dy).matrixTransform(m)));
      if(hit(.22) && !hit(-.17))supports.push(key);
    }
    const label=document.querySelector('[data-region="'+prefix+id+'_name"] text')?.getBoundingClientRect();
    const labelClear=!!label && label.width>0 && label.height>0 &&
      [...groups.values()].flat().every(el=>{
        const b=el.getBoundingClientRect();
        return b.left>label.right || b.right<label.left || b.top>label.bottom || b.bottom<label.top;
      });
    // A detached ball can still be round and seated. Check the union of
    // filled SVG paths along the upright tool axis, independently of the
    // model's layer names and the controller's collision representation.
    const top=Math.min(...points.map(p=>p.y));
    const fills=layers.map(el=>[el,el.getScreenCTM().inverse().multiply(root)]);
    const continuous=Array.from({length:97},(_,j)=>top+(y-top)*(j+2)/100).every(h=>
      fills.some(([el,m])=>el.isPointInFill(new DOMPoint(x,h).matrixTransform(m))));
    results.push({id,x,y,rounded:ratio>1.48 && ratio<2.65,supports,labelClear,continuous});
  }
  return results;
}

// Independent top-face probe for the horizontal detent regression.
// Sample all filled pin perimeters in the rail's SVG coordinates. Do
// not trust descriptor positions, generated captions or camera scale.
export function inspectSeat(i){
  const prefix="cue-"+i+"-";
  const marks=[...document.querySelectorAll('[data-region^="'+prefix+'art-"]')];
  const path=id=>marks.find(m=>m.dataset.region===prefix+id)?.querySelector("path");
  const rail=marks.find(m=>m.dataset.region.endsWith("_seat0"))?.dataset.region.slice(prefix.length,-6);
  if(!rail)return [];
  const groups=new Map();
  for(const m of marks){
    const layer=m.dataset.region.slice(prefix.length);
    const id=/^(.*)_(?:p\d+|f-[A-Za-z0-9]+)$/.exec(layer)?.[1];
    const p=m.querySelector("path");
    if(!id || !p || getComputedStyle(p).fill==="none")continue;
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(p);
  }
  const stock=groups.get(rail)?.[0],seats=[0,1].map(k=>path(rail+"_seat"+k));
  if(!stock || seats.some(p=>!p))return [];
  const inverse=stock.getScreenCTM().inverse(),top=stock.getBBox().y;
  const points=(el,count)=>{
    const length=el.getTotalLength(),m=inverse.multiply(el.getScreenCTM());
    return Array.from({length:count+1},(_,k)=>el.getPointAtLength(length*k/count).matrixTransform(m));
  };
  const grooves=seats.map(s=>points(s,2));
  if(grooves.some(([a,b,c])=>b.y<=top+1 || Math.abs(a.y-top)>.1 || Math.abs(c.y-top)>.1))return [];
  const results=[];
  for(const [id,layers] of groups){
    if(id===rail)continue;
    const outline=layers.flatMap(p=>points(p,384)),bottom=Math.max(...outline.map(v=>v.y));
    const tip=outline.filter(v=>bottom-v.y<.12);
    const x=tip.reduce((s,v)=>s+v.x,0)/tip.length;
    const seat=grooves.findIndex(([l,,r])=>x>l.x && x<r.x);
    if(seat<0)continue;
    const through=outline.some(v=>stock.isPointInFill(new DOMPoint(v.x,v.y-.12)));
    const touches=outline.some(v=>stock.isPointInFill(new DOMPoint(v.x,v.y+.15)));
    results.push({id,rail,seat,engaged:!through && touches && bottom>top+.45,clear:bottom<top-.5});
  }
  return results;
}

// Measure the rendered solid faces after camera, cue and viewport transforms.
// Do not use generated labels, expected coordinates or animation metadata.
export function inspectSlide({i,task}){
  function rect(id){
    const el=document.querySelector('[data-region="cue-'+i+'-art-'+id+'_p0"] path');
    return el && getComputedStyle(el).fill!=="none"?el.getBoundingClientRect():null;
  }
  const die=rect("load"),load=task==="press"?rect("sheet"):die,paired=task==="gripper",spring=task==="solenoid";
  if(!spring && !load)return;
  const gaps=[];
  let seated=true;
  if(task==="press")seated=!!die && Math.abs(die.top-load.bottom)<.35 &&
    load.width>=die.width && Math.abs(load.left+load.right-die.left-die.right)<.7;
  for(const suffix of paired?["A","B"]:["A"]){
    const h=rect("housing"+suffix),r=rect("rod"+suffix),s=rect("head"+suffix);
    if(!h || !r || !s)return;
    const vertical=r.height>r.width,sign=suffix==="A"?1:-1;
    const bounds=b=>{
      const lo=vertical?b.top:b.left,hi=vertical?b.bottom:b.right;
      return sign===1?[lo,hi]:[-hi,-lo];
    };
    const mid=b=>vertical?(b.left+b.right)/2:(b.top+b.bottom)/2;
    const [rear,front]=bounds(h),[start,end]=bounds(r),[back,tip]=bounds(s);
    const gap=spring?back-front:bounds(load)[0]-tip;
    seated &&= start>rear && start<front && front<back && Math.abs(end-back)<.35 &&
      Math.abs(mid(h)-mid(r))<.35 && Math.abs(mid(s)-mid(r))<.35 &&
      (spring || Math.abs(mid(load)-mid(s))<.35) && gap>=-.35;
    gaps.push(gap/(front-rear));
  }
  return {seated,gaps};
}

export function inspectIncline(i){
  const get=id=>document.querySelector('[data-region="cue-'+i+'-art-'+id+'"] path');
  const ramp=get("slide_p0"),roller=get("roller_p0"),shaft=get("shaft_p0");
  const a=get("guide_p0"),b=get("guide_p1");
  if(!ramp || !roller || !shaft || !a || !b)return;
  const [x,y,u,v]=ramp.getAttribute("d").match(/-?[\d.]+/g).map(Number);
  const first=new DOMPoint(x,y).matrixTransform(ramp.getScreenCTM());
  const last=new DOMPoint(u,v).matrixTransform(ramp.getScreenCTM());
  const dx=last.x-first.x,dy=last.y-first.y;
  const box=roller.getBoundingClientRect(),r=box.width/2;
  const cx=box.left+r,cy=box.top+box.height/2;
  const t=((cx-first.x)*dx+(cy-first.y)*dy)/(dx*dx+dy*dy);
  const distance=Math.hypot(cx-first.x-t*dx,cy-first.y-t*dy);
  const stem=shaft.getBoundingClientRect(),left=a.getBoundingClientRect(),right=b.getBoundingClientRect();
  return {
    round:r>1 && Math.abs(box.width-box.height)<.3,
    tangent:t>0 && t<1 && Math.abs(distance-r)<.35 && cy<first.y+t*dy,
    guided:Math.abs((stem.left+stem.right)/2-cx)<.3 && stem.top<left.top && stem.bottom>left.bottom &&
      Math.abs(left.right-stem.left)<.35 && Math.abs(right.left-stem.right)<.35,
    offset:(cy-left.top)/r
  };
}

export function inspectPassage(i){
  const shape=id=>document.querySelector('[data-region="cue-'+i+'-art-'+id+'"] path');
  const top=shape("support_p0"),bottom=shape("layer0_p0");
  const hub=shape("arm_p1"),end=shape("arm_p2"),stream=shape("layer1_p0");
  if(!top || !bottom || !hub || !end || !stream)return;
  const a=hub.getBoundingClientRect(),b=end.getBoundingClientRect();
  const roof=top.getBoundingClientRect(),floor=bottom.getBoundingClientRect();
  const x=a.left+a.width/2,y=a.top+a.height/2,u=b.left+b.width/2,v=b.top+b.height/2;
  const dx=u-x,dy=v-y;
  const air=[stream,shape("layer1_p1")].map(el=>el.getBoundingClientRect());
  const clear=air.every(box=>{
    if(box.top<roof.bottom || box.bottom>floor.top)return false;
    // A rectangle is clear of the swept blade at this pose when a
    // separating axis exists, including the radius of both end caps.
    const r=a.width/2;
    if(box.right<Math.min(x,u)-r || box.left>Math.max(x,u)+r || box.top>Math.max(y,v)+r)return true;
    const d=[box.left,box.right].flatMap(px=>[box.top,box.bottom].map(py=>
      ((px-x)*dy-(py-y)*dx)/Math.hypot(dx,dy)));
    return Math.min(...d)>r || Math.max(...d)< -r;
  });
  return {clear,closed:Math.abs(b.bottom-floor.top)<.35,mounted:Math.abs(y-roof.bottom)<.35,
    side:Math.sign(air[0].left+air[0].width/2-x)};
}

// Sample the WebView's actual paths, independently of the controller's
// curve subdivision. Remove just the common camera before comparing faces.
export function inspectCompression(){
  const nodes=["upper","pad","lower"].map(id=>document.querySelector('[data-region$="-story-'+id+'"]'));
  if(nodes.some(n=>!n || Number(n.getAttribute("opacity"))<.4))return null;
  const world=nodes[1].parentElement.getScreenCTM().inverse();
  const paths=nodes.map(node=>{
    const path=node.querySelector("path"),length=path.getTotalLength(),matrix=world.multiply(path.getScreenCTM());
    const count=Math.ceil(length/.8);
    return Array.from({length:count+1},(_,i)=>path.getPointAtLength(i*length/count).matrixTransform(matrix));
  });
  const mean=(p,k)=>p.reduce((sum,a)=>sum+a[k],0)/p.length;
  const diff=k=>mean(paths[2],k)-mean(paths[0],k);
  const normal=Math.abs(diff("y"))>Math.abs(diff("x"))?"y":"x",tangent=normal==="y"?"x":"y";
  if(diff(normal)<0)paths.reverse();
  const gap=(a,b)=>{
    const scan=(points,upper)=>{
      const face=new Map();
      for(let i=1;i<points.length;i++){
        let l=points[i-1],r=points[i];
        if(l[tangent]>r[tangent])[l,r]=[r,l];
        if(r[tangent]===l[tangent])continue;
        for(let k=Math.ceil(8*l[tangent]);k<=8*r[tangent];k++){
          const v=l[normal]+(r[normal]-l[normal])*(k/8-l[tangent])/(r[tangent]-l[tangent]);
          face.set(k,(upper?Math.max:Math.min)(face.get(k)??v,v));
        }
      }
      return face;
    };
    const first=scan(a,true),second=scan(b,false);
    let min=Infinity;
    for(const [x,v] of first)if(second.has(x))min=Math.min(min,second.get(x)-v);
    return min;
  };
  const values=paths[1].map(p=>p[normal]);
  return {worst:Math.max(Math.abs(gap(paths[0],paths[1])),Math.abs(gap(paths[1],paths[2]))),
    thickness:Math.max(...values)-Math.min(...values),hatching:nodes.filter(n=>n.querySelector("pattern")).length,
    label:nodes[1].getAttribute("aria-label"),subject:nodes[1].hasAttribute("data-subject")};
}
// Recover the circle and the mating faces from painted SVG geometry. Only
// the shared camera is removed. Local transforms remain in the measurement.
export function inspectRotary(){
  const path=id=>document.querySelector('[data-region$="-story-'+id+'"] path');
  const pin=path("pin"),round=pin??path("disk"),shoe=path("shoe"),head=path("head"),rod=path("rod");
  if(!round || !shoe || !head || !rod)return null;
  const camera=shoe.parentElement.parentElement.getScreenCTM().inverse();
  const pose=p=>camera.multiply(p.getScreenCTM());
  const point=(p,x,y)=>new DOMPoint(x,y).matrixTransform(pose(p));
  const center=p=>{
    const b=p.getBBox();
    return point(p,b.x+b.width/2,b.y+b.height/2);
  };
  const c=center(round),r=round.getBBox().width/2,face=center(shoe);
  const inside=(p,x,y)=>p.isPointInFill(new DOMPoint(x,y).matrixTransform(pose(p).inverse()));
  // Check for material immediately outside the circular boundary and
  // empty space immediately inside it, on both slot walls or the cam top.
  const fits=(x,y)=>inside(shoe,c.x+x*(r+.14),c.y+y*(r+.14)) &&
    !inside(shoe,c.x+x*(r-.14),c.y+y*(r-.14));
  const contact=pin?fits(-1,0) && fits(1,0):fits(0,-1);
  const axis=pin?"x":"y",tangent=pin?"y":"x";
  const box=rod.getBBox(),m=pose(rod);
  const joined=end=>{
    for(let i=0;i<5;i++){
      const p=new DOMPoint(pin?box.x+(end?box.width-i:i):box.x+box.width/2,
        pin?box.y+box.height/2:box.y+(end?i:box.height-i)).matrixTransform(m);
      if(inside(end?head:shoe,p.x,p.y))return true;
    }
    return false;
  };
  const drive=pose(pin?path("crank"):round);
  const blade=path("blade");
  const socket=point(head,327.1,132);
  const mounted=!blade || (inside(head,socket.x,socket.y) && inside(blade,socket.x,socket.y));
  return {contact,attached:joined(false) && joined(true) && mounted,slot:!!pin,
    slide:face[axis],slip:c[tangent]-face[tangent],angle:Math.atan2(drive.b,drive.a)*180/Math.PI,
    head:center(head)[axis]-face[axis],rod:center(rod)[axis]-face[axis]};
}
