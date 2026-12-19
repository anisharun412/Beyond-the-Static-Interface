import type {Studio} from "@ls/catalog";
import {arm,slider,InvalidSimulation,type Program,type XY} from "@ls/simulation";
import {pen,round} from "./art.ts";

// Reproject the verified linkage with a single uniform scale. Scaling axes
// separately would change rod lengths and turn the crank orbit into an ellipse.
export function projectRig(view:Studio,basis:Studio,i:number,
  [,cx,cy,s]:["rig",number,number,number],follows:["follow",string,string][],ink:string,accent:string){
  const a=pen(view.frames[i]);
  const shaft=basis.frames[i].find(m=>m[1]==="shaft");
  if(shaft?.[0]!=="circle")throw new InvalidSimulation("Missing rotation axis.");
  const x=(v:number)=>round(cx+(v-shaft[2])*s),y=(v:number)=>round(cy+(v-shaft[3])*s);
  const moving=new Set<string>();
  for(const track of basis.tracks??[])if(track.frame===i){
    for(const id of "id" in track?[track.id]:track.members)moving.add(id);
  }
  for(const m of basis.frames[i]){
    const id=m[1];
    if(!moving.has(id) && id!=="shaft")continue;
    if(m[0]==="circle")a.dot(id,x(m[2]),y(m[3]),round(m[4]*s),id==="pin" || id==="grip"?accent:ink);
    if(m[0]==="rect")a.rect(id,x(m[2]),y(m[3]),s*m[4],s*m[5],id==="seal"?ink:accent,round(s*m[7]));
    if(m[0]==="line")a.line(id,x(m[2]),y(m[3]),x(m[4]),y(m[5]),id==="crank" || id==="fore"?accent:ink,Math.min(18,round(s*m[7])));
  }
  for(const [,id,part] of follows){
    const art="art-"+id;
    if(!moving.has(part) || !view.frames[i].some(m=>m[1]===art) ||
      view.tracks?.some(t=>t.frame===i && ("id" in t?t.id===art:t.members.includes(art))))
      throw new InvalidSimulation("Follow an existing moving part with a separate, untracked art id.");
  }
  // A piston drawn in a different part of the canvas can look convincing
  // while the real joint moves through empty space. Require a physical mount
  // on the output, with the same identity and center on successive cues.
  for(const output of moving.has("slider")?["slider","crank"]:["load"]){
    const mount=basis.tracks?.find(t=>t.frame===i && "members" in t && t.members.includes(output));
    if(!mount || !("pivot" in mount))throw new InvalidSimulation("Missing rig attachment point.");
    const mounted=follows.some(([,id,part])=>{
      if(part!==output)return false;
      const art="art-"+id;
      const mark=view.frames[i].find(m=>m[1]===art);
      if(!mark || (mark[0]!=="rect" && mark[0]!=="circle"))return false;
      const mx=mark[2]+(mark[0]==="rect"?mark[4]/2:0);
      const my=mark[3]+(mark[0]==="rect"?mark[5]/2:0);
      const centered=Math.hypot(mx-x(mount.pivot[0]),my-y(mount.pivot[1]))<.05;
      return centered && (!i || view.tracks?.some(t=>t.frame===i-1 && "members" in t &&
        t.members.includes(output) && t.members.includes(art)));
    });
    if(!mounted){
      const center=output==="crank"?"p.shaftX,p.shaftY":"p.x,p.y";
      throw new InvalidSimulation("Center your moving part on the "+output+" mount in every cue. Use const p=rig(x,y,s); circle('hub',"+center+",19,'#49c'); follow('hub','"+output+"'); Keep its id fixed.");
    }
  }
  for(const track of basis.tracks??[]){
    if(track.frame!==i)continue;
    const members="id" in track?[track.id]:[...track.members];
    const attached=follows.filter(t=>members.includes(t[2])).map(t=>"art-"+t[1]);
    const points=track.points.map(([dx,dy,r,z,o])=>
      [round(s*dx),round(s*dy),r,z,o] as typeof track.points[number]);
    const tracks=view.tracks??=[];
    if("id" in track && !attached.length){
      tracks.push({frame:i,id:track.id,points});
      continue;
    }
    let pivot:XY;
    if("pivot" in track)pivot=[x(track.pivot[0]),y(track.pivot[1])];
    else{
      const line=view.frames[i].find(m=>m[1]===track.id);
      if(line?.[0]!=="line")throw new InvalidSimulation("Link missing its midpoint.");
      pivot=[(line[2]+line[4])/2,(line[3]+line[5])/2];
    }
    tracks.push({frame:i,members:[...members,...attached],pivot,points});
  }
}

// Read back the scaled output rather than trusting the unscaled reference
// alone. Tolerance includes two rounds of hundredth-unit quantization.
export function auditRig(p:Program,view:Studio,i:number,[,x,y,s]:["rig",number,number,number]){
  const compare=(v:number,expected:number)=>{
    if(!(Math.abs(v-expected)<.035))throw new InvalidSimulation("Incorrect linkage pose.");
  };
  const sample=(id:string,k:number)=>{
    const track=view.tracks?.find(t=>t.frame===i && ("id" in t?t.id===id:t.members.includes(id)));
    if(!track?.points[k])throw new InvalidSimulation("Missing linkage track.");
    return track.points[k];
  };
  const shaft=view.frames[i].find(m=>m[1]==="shaft");
  if(shaft?.[0]!=="circle")throw new InvalidSimulation("Missing shaft.");
  compare(shaft[2],x);compare(shaft[3],y);
  for(let k=0;k<=12;k++){
    const u=(i+k/12)/view.frames.length;
    if(p.kind==="crank"){
      const pose=slider(u*360,p.rodRatio??3);
      const joint=view.frames[i].find(m=>m[1]==="joint");
      if(joint?.[0]!=="circle")throw new InvalidSimulation("Missing joint.");
      compare(joint[2]+sample("slider",k)[0],x+s*(pose.x-112));
      compare(joint[3]+sample("slider",k)[1],y);
      compare(sample("crank",k)[2],-u*360);
      compare(sample("rod",k)[2],pose.rodAngle);
    }else if(p.kind==="arm"){
      const pose=arm(p,u*u*(3-2*u));
      const load=sample("load",k),fore=sample("fore",k);
      compare(load[0],s*(pose.tip[0]-210));compare(load[1],s*(pose.tip[1]-193));
      compare(fore[0],s*(pose.joint[0]-210));compare(fore[1],s*(pose.joint[1]-193));
      compare(sample("upper",k)[2],-pose.shoulder);
      compare(fore[2],-pose.shoulder-pose.elbow);
    }
  }
}
