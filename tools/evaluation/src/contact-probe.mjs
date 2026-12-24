// Runs in the WebView and in the independent Edge playback test. Measure
// rendered paths after all actor and camera transforms, without plan data.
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
