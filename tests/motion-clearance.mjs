import assert from "node:assert/strict";
import {compileMechanism,samplePart,sampleSignal} from "@ls/choreography";

// Independently apply the emitted SVG transforms to each rectangle corner.
// A fixed seed keeps failures reproducible, including fractional coordinates.
function transform(point,svg){
  if(svg==="none")return point;
  const values=svg.match(/-?[0-9]+(?:\.[0-9]+)?(?:e[+-]?\d+)?/g).map(Number);
  if(svg.startsWith("rotate")){
    const [degrees,x,y]=values,dx=point.x-x,dy=point.y-y;
    const c=Math.cos(degrees*Math.PI/180),s=Math.sin(degrees*Math.PI/180);
    return {x:x+c*dx-s*dy,y:y+s*dx+c*dy};
  }
  if(svg.includes("scale")){
    const [x,y,k]=values;
    return {x:x+k*(point.x-x),y:y+k*(point.y-y)};
  }
  assert.ok(svg.startsWith("translate"));
  return {x:point.x,y:point.y+values[1]};
}

export function verifyClearance(){
  const motions=["spin","reverse","swing","pulse","lift","press","glow","flow"];
  let seed=3027,detours=0;
  function random(max){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2**32*max;
  }
  for(let trial=0;trial<240;trial++){
    const corners=[];
    const parts=Array.from({length:4},(_,i)=>{
      const x=random(90),y=random(90),r=x+random(100-x),b=y+random(100-y);
      corners.push([{x,y},{x:r,y},{x:r,y:b},{x,y:b}]);
      return {id:"p"+i,...(i && {parent:"p"+(i-1)}),motion:motions[Math.floor(random(motions.length))],
        path:"M"+x+" "+y+"H"+r+"V"+b+"H"+x+"Z"};
    });
    const a={id:"A",rect:{x:20,y:random(400)+40,w:140,h:100},figure:{designHash:"a",design:{version:2,parts}}};
    const b={...a,id:"B",rect:{x:810,y:random(400)+40,w:160,h:100},causeOf:"A"};
    const walls=Array.from({length:10},(_,i)=>({id:"w"+i,rect:{x:175+random(510),y:random(500),w:random(110),h:random(130)}}));
    const nodes=[a,b,...walls];
    const plan=compileMechanism(nodes,{viewport:{w:1000,h:640}});
    const track=plan.objects[0];
    const [x,y,w,h]=track.viewBox.split(" ").map(Number);
    const route=plan.links[0].route;
    assert.ok(route,"No signal on trial "+trial);
    if(route.points.length>2)detours++;
    for(let t=0;t<=100;t++){
      const transforms=track.parts.map(p=>samplePart(p,t/100*track.end).transform);
      for(const [i,shape] of corners.entries()){
        for(let p of shape){
          for(let j=i;j>=0;j--)p=transform(p,transforms[j]);
          assert.ok(p.x>=x && p.y>=y && p.x<=x+w && p.y<=y+h,"Clipping on trial "+trial+" at "+t+"%");
        }
      }
      const v=sampleSignal(route,t/100);
      const r=route.radius+1-1e-6;
      assert.ok(v.x>=r && v.y>=r && v.x+r<=1000 && v.y+r<=640);
      for(const {rect:q} of nodes){
        assert.ok(v.x+r<=q.x || v.y+r<=q.y || v.x-r>=q.x+q.w || v.y-r>=q.y+q.h,
          "Marker collision on trial "+trial+" at "+t+"%");
      }
    }
  }
  assert.ok(detours>0);
}
