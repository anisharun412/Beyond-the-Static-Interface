import type {Studio} from "@ls/catalog";
import type {Program,XY} from "@ls/simulation";
import {arm,InvalidSimulation,slider} from "@ls/simulation";
import {dark,drawing,grid,ink,move,muted,panel,pen,round,warm} from "./art.ts";

// The drawing is the same local rig on every cue. The tracks use absolute
// poses relative to that rig, so entering a cue never adds a second tween.
function curve(scene:Studio,frame:number,at:(u:number)=>number,accent:string,unit:string,steps:number){
  const a=pen(scene.frames[frame]);
  a.text("axis",240,20,unit,muted,12);
  for(const [j,label] of ["100%","50%","0%"].entries()){
    const y=57+57.5*j;
    a.text("level"+j,18,y,label,muted,10);
    a.line("row"+j,40,y,440,y,grid);
  }
  for(let i=0;i<=steps;i++){
    const x=40+400*i/steps;
    a.line("tick"+i,x,46,x,183,grid);
    a.text("step"+i,x,204,Math.round(100*i/steps)+"%",muted,11);
  }
  a.line("axisX",40,183,440,183,grid,2);
  const y=(u:number)=>172-115*at(u);
  const d=Array.from({length:41},(_,j)=>(j?"L":"M")+(40+10*j)+" "+round(y(j/40))).join("");
  a.path("curve",d,accent,3);
  a.line("cursor",40,45,40,183,warm,1);
  a.dot("point",40,115,6,warm);
  move(scene,frame,{id:"cursor"},t=>[400*(frame+t)/steps,0]);
  move(scene,frame,{id:"point"},t=>[400*(frame+t)/steps,y((frame+t)/steps)-115]);
}

export function crankViews(p:Extract<Program,{kind:"crank"}>,accent:string){
  const ratio=p.rodRatio??3;
  const steps=[
    "The rotating crank carries a pin around the shaft. The rod pulls the slider away from its farthest position.",
    "The slider reaches the other end of its stroke at half a revolution. Its velocity falls to zero at this turning point.",
    "The crank keeps turning in the same direction. The connecting rod now pushes the slider back.",
    "One revolution completes one return stroke. Travel between the two turning points is twice the crank radius."
  ];
  const rig=drawing("Slider–crank · one revolution",steps);
  const graph=drawing("Displacement from start",steps.map((_,i)=>{
    const travel=round(100*slider((i+1)*90,ratio).travel/82);
    return "At "+(i+1)*90+"° the displacement is "+travel+"% of the stroke.";
  }),"#101e35");
  for(let i=0;i<4;i++){
    const a=pen(rig.frames[i]);
    const pose=(t:number)=>slider(90*(i+t),ratio);
    a.text("legend",110,20,"KINEMATIC SIMULATION",muted,11);
    a.value("ratio",362,20,"Rod / radius",ratio,ink,13);
    a.line("guide",39,120,445,120);
    a.dot("wheel",112,120,57,grid);
    a.dot("well",112,120,51,dark);
    a.dot("rim",112,120,42,panel);
    for(let k=0;k<8;k++){
      const angle=k*Math.PI/4;
      a.dot("notch"+k,112+54*Math.cos(angle),120+54*Math.sin(angle),1.5,muted);
    }
    const center=112+41*ratio;
    for(const y of [88,152])a.line("rail"+y,center-61,y,center+61,y,muted,3);
    a.rect("slider",center-16,94,32,52,accent);
    a.rect("seal",center+6,94,4,52,panel,0);
    a.line("crank",112,120,153,120,warm,10);
    a.dot("shaft",112,120,8,ink);
    a.line("rod",153,120,153+ratio*41,120,ink,6);
    a.dot("pin",153,120,7,warm);
    a.dot("joint",center,120,6,dark);
    a.text("key1",112,197,"Crank",warm,12);
    a.text("key2",319,197,"Guided slider",accent,12);
    a.text("phase",240,222,i*90+"° to "+(i+1)*90+"°",muted,12);
    move(rig,i,{members:["crank","pin"],pivot:[112,120]},t=>[0,0,-90*(i+t)]);
    move(rig,i,{members:["slider","seal","joint"],pivot:[center,120]},t=>[pose(t).x-center,0]);
    move(rig,i,{id:"rod"},t=>{
      const {pin,x,rodAngle}=pose(t);
      return [(pin[0]+x-306-ratio*41)/2,(pin[1]-120)/2,rodAngle];
    });
    curve(graph,i,u=>slider(360*u,ratio).travel/82,accent,"Fraction of stroke  /  cycle progress",4);
  }
  return p.paired===false?[rig]:[rig,graph];
}

export function armViews(p:Extract<Program,{kind:"arm"}>,accent:string){
  const steps=["The base rotates the first link. Its end is the moving origin for the elbow.",
    "The second link rotates relative to the first. The gripper and payload share its endpoint.",
    "Both joints slow to a stop. The payload stays attached through the move."];
  const rig=drawing("Two-link arm · planar motion",steps);
  const phase=(u:number)=>u*u*(3-2*u);
  const track=drawing("Joint timing",steps.map((_,i)=>{
    const end=arm(p,phase((i+1)/3));
    return "At this boundary the shoulder is at "+round(end.shoulder)+"° and the relative elbow angle is "+round(end.elbow)+"°.";
  }));
  const xy=(u:number)=>arm(p,phase(u));
  for(let k=0;k<=60;k++){
    const {tip:[x,y]}=xy(k/60);
    if(x<20 || x>460 || y<20 || y>207)throw new InvalidSimulation("Keep the gripper above the base. Try shoulder 100 to 28 and elbow -45 to 12 degrees.");
  }
  if(xy(0).shoulder===xy(1).shoulder && xy(0).elbow===xy(1).elbow)
    throw new InvalidSimulation("Choose two different joint poses.");
  for(let i=0;i<3;i++){
    const a=pen(rig.frames[i]);
    const pose=(t:number)=>xy((i+t)/3);
    a.text("mode",88,22,"SIMULATION",muted,12);
    a.rect("base",173,191,74,15,grid);
    a.line("ground",46,207,434,207,muted,2);
    a.line("upper",210,193,294,193,accent,14);
    a.dot("shaft",210,193,12,ink);
    a.line("fore",210,193,272,193,warm,10);
    a.dot("joint",210,193,9,ink);
    a.dot("grip",210,193,12,panel);
    a.rect("load",203,186,14,14,warm,2);
    a.text("first",135,225,"Shoulder",accent,12);
    a.text("second",340,225,"Elbow",warm,12);
    const base:XY=[210,193];
    move(rig,i,{id:"upper"},t=>{
      const {joint,shoulder}=pose(t);
      return [(joint[0]-294)/2,(joint[1]-193)/2,-shoulder];
    });
    move(rig,i,{members:["fore","joint"],pivot:base},t=>{
      const {joint,shoulder,elbow}=pose(t);
      return [joint[0]-210,joint[1]-193,-shoulder-elbow];
    });
    move(rig,i,{members:["grip","load"],pivot:base},t=>{
      const {tip}=pose(t);
      return [tip[0]-210,tip[1]-193];
    });
    curve(track,i,phase,accent,"Joint travel  /  elapsed time",3);
  }
  return p.paired===false?[rig]:[rig,track];
}
