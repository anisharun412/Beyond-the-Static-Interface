import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {executeModel} from "@ls/simulation";
import {resolveStudio} from "../packages/catalog/src/studio.ts";
import {simulateModel} from "../services/scene-controller/src/simulation/model.ts";
import {composeFilm} from "../services/scene-controller/src/simulation/film-composition.ts";
import {spatialFilm} from "../services/scene-controller/src/simulation/spatial-film.ts";
import {followRoute} from "../services/scene-controller/src/simulation/physical-links.ts";
import {move} from "../services/scene-controller/src/simulation/art.ts";
import {cooling,chamberFilm,driveFixture,diagonalBelt,inclineFixture,passageFixture} from "./model-fixtures.mjs";
import {inspectIncline,inspectPassage,inspectSlide} from "../tools/evaluation/src/contact-probe.mjs";
import {opposedFilm,slideFixture,seatedValve,shutter,beamFixture} from "./model-fixtures.mjs";
import {questions,seatCycle,roundedContact} from "../tools/evaluation/src/score.mjs";
import {crossSlide,recessFixture,cutawayStory,compressedJoint} from "./model-fixtures.mjs";
import {inspectCompression,inspectRotary} from "../tools/evaluation/src/contact-probe.mjs";
import {rotaryStudy,pinStudy,impactStudy,approachStudy} from "./model-fixtures.mjs";
import {inspectSeat,inspectProfile} from "../tools/evaluation/src/contact-probe.mjs";

function namedRecess(){
  const fixture=structuredClone(recessFixture);
  const parts=fixture.rig.actors[1].parts;
  parts[0].feature="nose";
  parts.unshift({feature:"shank",rect:[25,0,50,35],color:"#3bc"});
  return fixture;
}

const world=simulateModel({...cooling,art:cooling.art.map(([kind,id,...args])=>[kind,id+"_0",...args])}).views[0];
for(const frame of world.frames)frame.push(["path","art-guide-pipe","M48 20 L100 20 L100 44 L420 44","#456",10],
  ["circle","art-guide-flow",48,20,5,"#fc1"]);
followRoute(world,"art-guide-flow",[[48,20],[100,20],[100,44],[420,44]],[0,1,0,1]);
for(const [i,frame] of world.frames.entries()){
  frame.push(["path","art-arm_0-spin","M430 80 L450 76 L458 80 L450 84 Z","#ffa955",0]);
  move(world,i,{id:"art-arm_0-spin"},t=>[0,0,60*Math.max(0,i-1+t)]);
}
const scene=composeFilm(world,executeModel(cooling),{shots:["wide","core","probe","wide"]},true);
assert.ok(scene);
const encoderPlan={
  title:"Encoder",paper:"#101223",square:true,parts:[
    {id:"guard",role:"shell",label:"Guard",path:"M4 3H96V97H4Z",finish:"linework",color:"#58a"},
    {id:"disc",role:"inside",label:"Disc",path:"M20 50Q20 20 50 20Q80 20 80 50Q80 80 50 80Q20 80 20 50Z",color:"#de8"},
    {id:"index",role:"inside",label:"Index",path:"M65 48H70V52H65Z",color:"#c23"},
    {id:"reader",role:"inside",label:"Reader",path:"M80 45H92V55H80Z",color:"#6ab"}
  ],shots:[
    {view:"wide",focus:"guard",caption:"The guard surrounds the shaft."},
    {view:"section",focus:"reader",caption:"The reader faces the rim."},
    {view:"close",focus:"disc",caption:"The mark turns with the disc.",motion:"rotate",together:["index"]}
  ]
};
const encoder=spatialFilm(encoderPlan,undefined,"Show a motor in cross-section with a close-up of the disc.");
const readerScene=spatialFilm(encoderPlan,undefined,questions.spindleStory);
const coupled=impactStudy();
coupled.parts.push({id:"arm",role:"inside",label:"Armature",path:"M9 43H18V57H9Z",color:"#a53"});
coupled.shots[1].motion="hold";
coupled.shots[1].caption="The coil drives the armature and print pin toward the ribbon.";
const data=resolveStudio(scene);
const relay=spatialFilm({title:"Sound pickup",paper:"#111827",
  scenery:[{path:"M0 90Q32 46 100 90L100 98H0Z",color:"#508",motion:"rise"}],
  actors:["Microphone","Preamp","Monitor"].map((label,i)=>({
    id:"n"+i,label,icon:["microphone","chip","scope"][i],color:"#fc6",x:15+35*i,y:i===1?25:70
  })),
  beats:[{from:"n0",to:"n1",payload:"audio voltage",medium:"wave",camera:"follow"},
    {from:"n1",to:"n2",payload:"amplified voltage",medium:"wave",camera:"reveal"}]
},undefined,"How does a microphone signal travel through a preamp?");
const suspension=resolveStudio(spatialFilm({title:"Moving assembly",steps:["At rest","Rise","Hold","Lower"],
  rig:{suspension:{support:"support",load:"load"},actors:[
    {id:"wheel",box:[15,70,64,64],turn:{pivot:[50,50],angles:[0,90,90,20],repeat:5},
      parts:[{path:"M45 50 Q30 15 62 8 L55 50 Z",color:"#fcb"}]},
    {id:"support",box:[90,0,300,50],parts:[{path:"M0 0 H100 V20 Q50 60 0 20 Z",color:"#df9"}]},
    {id:"load",box:[180,174,120,50],to:[180,88,120,50],poses:[0,1,1,.25],
      parts:[{path:"M5 25 H95 V95 H5 Z",color:"#fc6"}]}
  ]}}));
assert.ok(suspension);
const gate=spatialFilm({title:"Access",steps:["Closed","Raise","Hold","Lower"],
  support:{box:[65,125,30,90],at:[50,10],parts:[{rect:[0,0,100,100],color:"#578"}]},
  arm:{width:225,height:16,pivot:[5,50],angles:[0,-85,-85,0],label:"Barrier",
    parts:[{rect:[0,0,100,100],color:"#f85"}]},
  surroundings:[{role:"rider",box:[250,180,14,14],centers:[[250,180],[375,150],[390,190],[410,180]],
    parts:[{path:"M0 10 H100 Q50 100 0 10 Z",color:"#fff"}]},
    {role:"surface",box:[40,193,400,24],parts:[{rect:[0,25,100,75],color:"#63b"}]}]});
const ports=["rounded","flared","stepped"].map((lip,i)=>spatialFilm({
  title:"Gap sensor",paper:"#eef",mount:"#124",finish:"section",
  layers:[{label:"Diaphragm",color:"#933",thickness:4}],support:"ends",
  opposingPlate:{label:"Electrode",color:"#158"},direction:"down",travel:12,
  inlet:{lip,bore:6+7*i,color:"#236"},overview:"Pressure enters the port.",
  rest:"The gap is open.",loaded:"The diaphragm flexes.",consequence:"Capacitance rises.",release:"The diaphragm straightens."
},undefined,"How does a capacitive pressure sensor work? Show a cutaway."));
const bundle=await build({
  stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
    import {createRoot} from "react-dom/client";
    import {LiveStage} from "./apps/desktop/src/LiveStage";
    import {StageGroup} from "./apps/desktop/src/StageGroup";
    import {StudioView} from "./apps/desktop/src/AuthoredView";
    import {reviewStudioPixels} from "./apps/desktop/src/reviewFrame";
    import {flushSync} from "react-dom";
    import {timeline} from "./apps/desktop/src/cinematicTimeline";
    const data=${JSON.stringify(data)};
    const root=createRoot(document.getElementById("root"));
    window.portProbe=async()=>{
      const mount=document.createElement("div");
      document.body.appendChild(mount);
      const preview=createRoot(mount);
      const results=[];
      for(const scene of ${JSON.stringify(ports)}){
        const verdict=await reviewStudioPixels({objects:[{op:1,stage:{studio:scene}}]});
        flushSync(()=>preview.render(<StudioView scene={scene} index={0} progress={1} time={1} interactive={false} hold={()=>{}}/>));
        const paths=[...mount.querySelectorAll('g[data-region^="cue-0-story-"] path')];
        const solid=(x,y)=>paths.some(p=>p.isPointInFill(new DOMPoint(x,y)));
        const clear=Array.from({length:64},(_,j)=>j+44).every(y=>!solid(240,y));
        const walls=solid(174,76) && solid(306,76);
        results.push({verdict,clear,walls});
      }
      preview.unmount();
      mount.remove();
      return results;
    };
    window.pixelProbe=async()=>{
      const review=async(covered,blank,finish)=>{
        const frames=["#f60","#268"].map((color,i)=>[
          ["circle","art-source",120,80,32,blank?"#112233":color],
          ["rect","art-shell",covered?70:200,30,100,110,blank?"#112233":"#ddd",0],
          ["text","v-lux",340,90,"Intensity "+i,"#fff",12],
          ["line","trend-axis-0",310,110,380,110+i*12,"#777",1]]);
        const studio={title:"Lamp",background:"#112233",finish,steps:["Start","End"],frames};
        return reviewStudioPixels({objects:[{op:2,stage:{studio}}]});
      };
      const blade=async(width,ink,covered=false)=>{
        const marks=[
          ["circle","art-casing_p0",200,120,85,"#123"],
          ["path","art-rotor_r1","M200 120 L200 54 L"+(200+width)+" 54 Z",ink,0],
          ["circle","art-tracer_edge",covered?200:350,90,covered?65:10,"#aaa"]];
        const studio={title:"Rotor",background:"#eee",steps:["Start","Turn"],frames:[marks,marks]};
        if(covered==="midpoint"){
          // An opaque foreground part clears both endpoint frames but
          // hides the moving blade halfway through the second cue.
          marks[2][2]=60;
          studio.tracks=[{frame:1,members:["art-tracer_edge"],pivot:[60,90],
            points:[[0,0,0,1,1],[280,0,0,1,1]]}];
        }
        return reviewStudioPixels({objects:[{op:2,stage:{studio}}]});
      };
      const wheels=async(ink)=>{
        const marks=[["circle","art-driver_p0",100,120,45,"#123"],["circle","art-driven_p0",200,120,55,"#123"],
          ["line","art-driver_index",100,80,100,92,"#fff",3],["line","art-driven_index",200,70,200,85,ink,3]];
        const studio={title:"Drive",background:"#eee",steps:["Start","Turn"],frames:[marks,marks]};
        return reviewStudioPixels({objects:[{op:2,stage:{studio}}]});
      };
      const section=async(hidden)=>{
        const caseMark=["path","story-case","M30 60H420V170H30Z","#123",0];
        const reed=["path","story-reed","M70 90H310V108H70Z","#fe9",0];
        const frames=["case","reed"].map((id,i)=>[
          ...(!i || hidden?[reed,caseMark]:[caseMark,reed]),
          ["text","take-"+i,60,13,"View","#123",9],["text","subject-"+i+"-"+id,380,13,id,"#123",10]
        ]);
        const studio={title:"Bender",background:"#eee",finish:"alloy",steps:["Case","Reed"],frames};
        return reviewStudioPixels({objects:[{op:2,stage:{studio}}]});
      };
      return [await review(false,false,"luminous"),await review(true,false,"alloy"),
        await review(false,true,"flat"),await review(false,false,undefined),
        await blade(20,"#ffc"),await blade(1,"#ffc"),await blade(20,"#124"),await blade(20,"#ffc",true),
        await wheels("#fff"),await wheels("#123"),await blade(20,"#ffc","midpoint"),
        await section(true),await section(false)];
    };
    window.materialProbe=async()=>{
      const node=document.createElement("div");
      document.body.appendChild(node);
      const test=createRoot(node);
      const frame=[["circle","art-source",120,80,50,"#6bf"],["rect","art-plate",60,145,120,15,"#eee",2],
        ["path","art-wire","M25 40C40 40 40 90 25 90","#e96",6],
        ["text","v-lux",340,90,"Intensity 12","#fff",12],["line","trend-axis-0",310,110,380,110,"#777",1]];
      const render=(marks,progress,finish)=>{
        const scene={finish,title:"Lamp",background:"#123",steps:["Start","End"],frames:[
          marks,marks.map((m,i)=>i?m:[...m.slice(0,5),"#235"])]};
        flushSync(()=>test.render(<StudioView scene={scene} index={1} time={progress} progress={progress} interactive hold={()=>{}}/>));
        const lens=node.querySelector("circle");
        return [node.querySelectorAll("linearGradient,radialGradient").length,
          node.querySelectorAll("g[role=button]").length,lens.dataset.ink??lens.getAttribute("fill"),
          node.querySelector("radialGradient")?.id===lens.getAttribute("fill").slice(5,-1)];
      };
      const samples=[render(frame,0),render(frame,1),render(frame,0),render(frame.slice(0,-1),0)];
      // Rasterize the real SVG, including paint servers. The face should
      // have different texture and light even with its history hidden.
      for(const finish of ["flat","section","alloy","luminous"]){
        const levels=[];
        for(const t of [0,1,0]){
          render(frame.slice(0,-1),t,finish);
          const svg=node.querySelector("svg").cloneNode(true);
          svg.setAttribute("width","480");svg.setAttribute("height","240");
          const img=new Image();
          img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));
          await img.decode();
          const canvas=document.createElement("canvas");
          canvas.width=480;canvas.height=240;
          const ctx=canvas.getContext("2d");
          ctx.drawImage(img,0,0);
          const pixels=ctx.getImageData(96,58,48,44).data;
          const red=Array.from(pixels).filter((_,i)=>i%4===0);
          levels.push([new Set(red).size,Math.round(red.reduce((a,b)=>a+b,0)/red.length)]);
        }
        samples.push(levels);
      }
      test.unmount();node.remove();
      return samples;
    };
    const encoder=${JSON.stringify(encoder)};
    const readerScene=${JSON.stringify(readerScene)};
    window.readerProbe=()=>{
      const i=readerScene.frames.findIndex(f=>f.some(m=>m[1].startsWith("take-") && m[4].endsWith("Close-up")));
      const observations=[];
      for(let n=0;n<=180;n++){
        flushSync(()=>root.render(<StudioView scene={readerScene} index={i} time={1}
          progress={(7+5*n/180)/12} interactive hold={()=>{}}/>));
        const paths=[...document.querySelectorAll('[data-region^="cue-'+i+'-story-"]')].filter(el=>
          +el.getAttribute("opacity")>.5).map(el=>el.querySelector("path"));
        const sensor=paths.at(-3),wheel=paths.at(-2),marker=paths.at(-1);
        const relative=p=>sensor.getScreenCTM().inverse().multiply(p.getScreenCTM());
        const center=p=>{
          const b=p.getBBox();
          return new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(relative(p));
        };
        const {x,y}=center(wheel),m=center(marker),b=sensor.getBBox();
        const gate=new DOMPoint(b.x+b.width*.15,b.y+b.height/2).matrixTransform(relative(wheel).inverse());
        const fixed=sensor.getBoundingClientRect();
        observations.push({visible:!wheel.isPointInFill(gate),radius:Math.hypot(x-m.x,y-m.y),x:fixed.x,y:fixed.y});
      }
      return observations;
    };
    window.attachedAt=p=>{
      flushSync(()=>root.render(<StudioView scene={encoder} index={2} time={1}
        progress={p} interactive hold={()=>{}}/>));
      const part=id=>document.querySelector('[data-region="cue-2-story-'+id+'"] path');
      const world=part("reader").getScreenCTM().inverse();
      const center=id=>{
        const path=part(id),b=path.getBBox();
        return new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(world.multiply(path.getScreenCTM()));
      };
      const disc=center("disc"),mark=center("index");
      return {r:Math.hypot(mark.x-disc.x,mark.y-disc.y),x:mark.x-disc.x,
        wire:getComputedStyle(part("guard")).fill==="none",cx:disc.x,cy:disc.y};
    };
    const passages=${JSON.stringify(["left","right"].map(direction=>spatialFilm({...passageFixture,
      passage:{...passageFixture.passage,direction}},undefined,questions.damper)))};
    window.samplePassage=(side,i,p)=>{
      flushSync(()=>root.render(<StudioView scene={passages[side]} index={i} time={Math.min(p*2.5,1)}
        progress={p} interactive hold={()=>{}}/>));
      return (${inspectPassage.toString()})(i);
    };
    const slides=${JSON.stringify(["press","solenoid","gripper"].flatMap(task=>
      (task==="press"?["vertical"]:["horizontal","vertical"]).map(axis=>{
        const input=slideFixture(task,axis);
        input.drive.profile=[52,100,92,76,44];
        return {task,scene:spatialFilm(input,undefined,questions[task])};
      })))};
    const valve=${JSON.stringify(spatialFilm(seatedValve,undefined,questions.checkvalve))};
    const gateScene=${JSON.stringify(spatialFilm(shutter,undefined,questions.slidegate))};
    const clearOfNames=(i,box)=>{
      const names=document.querySelectorAll('[data-region^="cue-'+i+'-art-"][data-region$="_name"] text');
      return names.length>=2 && Array.from(names).every(name=>{
        const b=name.getBoundingClientRect();
        return b.right<box.left || b.left>box.right || b.bottom<box.top || b.top>box.bottom;
      });
    };
    const sight=${JSON.stringify(spatialFilm(beamFixture,undefined,questions.interrupter))};
    const rotary=${JSON.stringify([questions.camStory,questions.yokeStory].map(q=>spatialFilm(rotaryStudy,undefined,q)))};
    const strike=${JSON.stringify(spatialFilm(pinStudy,undefined,questions.pinStory))};
    const linked=${JSON.stringify(spatialFilm(coupled,undefined,questions.pinStory))};
    const approach=${JSON.stringify(spatialFilm(approachStudy(),undefined,questions.focusStory))};
    window.clearanceAt=(i,p)=>{
      flushSync(()=>root.render(<StudioView scene={approach} index={i} time={1}
        progress={p} interactive hold={()=>{}}/>));
      const get=id=>document.querySelector('[data-region$="-story-'+id+'"] path');
      const lens=get("lens"),sample=get("sample");
      return (sample.getBoundingClientRect().top-lens.getBoundingClientRect().bottom)/lens.getScreenCTM().d;
    };
    window.gapAt=(p,shot)=>{
      flushSync(()=>root.render(<StudioView scene={shot?linked:strike} index={shot??2} time={1}
        progress={p} interactive hold={()=>{}}/>));
      const path=id=>document.querySelector('[data-region$="-story-'+id+'"] path');
      const pin=path("tip"),ink=path("ink");
      const clip=pin.ownerSVGElement,box=clip.viewBox.baseVal,m=clip.getScreenCTM();
      const lo=new DOMPoint(box.x,box.y).matrixTransform(m);
      const hi=new DOMPoint(box.x+box.width,box.y+box.height).matrixTransform(m);
      const a=pin.getBoundingClientRect(),b=ink.getBoundingClientRect();
      if([a,b].some(r=>r.left<lo.x || r.right>hi.x || r.top<lo.y || r.bottom>hi.y) ||
         a.bottom<b.top || b.bottom<a.top)
        throw Error("Contact cropped or off axis "+JSON.stringify({p,a,b,lo,hi}));
      const gap=(b.left-a.right)/pin.getScreenCTM().a;
      if(!shot)return gap;
      const dot=path("dot").closest("[data-region]");
      const mark=path("dot").getBBox(),arm=path("arm").getBoundingClientRect();
      return {gap,opacity:Number(getComputedStyle(dot).opacity),joint:a.left-arm.right,
        aspect:mark.width/mark.height,round:path("dot").getAttribute("d").includes("C")};
    };
    window.rotaryAt=(kind,i,p)=>{
      flushSync(()=>root.render(<StudioView scene={rotary[kind]} index={i} time={1}
        progress={p} interactive hold={()=>{}}/>));
    };
    window.compressionAt=(i,p)=>{
      const scene=${JSON.stringify(spatialFilm(compressedJoint,undefined,questions.sealStory))};
      flushSync(()=>root.render(<StudioView scene={scene} index={i} time={1}
        progress={p} interactive hold={()=>{}}/>));
    };
    window.sampleStory=(i,p)=>{
      const scene=${JSON.stringify(spatialFilm(cutawayStory,undefined,questions.speakerStory))};
      flushSync(()=>root.render(<StudioView scene={scene} index={i} time={1}
        progress={p} interactive hold={()=>{}}/>));
      const get=id=>document.querySelector('[data-region="cue-'+i+'-'+id+'"]');
      const coil=get("story-coil"),clip=coil.ownerSVGElement;
      const scale=clip.getScreenCTM().inverse().multiply(coil.parentElement.getScreenCTM()).a;
      const gradient=coil.querySelector("linearGradient");
      return {scale,clip:clip.getAttribute("overflow"),active:coil.getAttribute("role"),
        filled:!!gradient && coil.querySelector("path").getAttribute("fill")==="url(#"+gradient.id+")",
        shell:get("story-case").getAttribute("pointer-events"),pose:coil.style.transform,
        header:get("take-"+i).ownerSVGElement===clip.ownerSVGElement,
        width:coil.getBBox().width,path:coil.querySelector("path").getAttribute("d")};
    };
    window.sampleRelay=()=>{
      const scene=${JSON.stringify(relay)};
      const poses=new Set(),moves=new Set(),captions=new Set();
      let maxGap=0,views=0;
      for(let i=0;i<2;i++)for(let j=0;j<=24;j++){
        flushSync(()=>root.render(<StudioView scene={scene} index={i} time={1}
          progress={j/24} interactive hold={()=>{}}/>));
        const key=id=>document.querySelector('[data-region="cue-'+i+'-'+id+'"]');
        const device=key("art-unit"+i+"-base");
        const lane=key("lane-"+i+"-"+(i+1)).querySelector("path");
        const box=device.querySelector("circle").getBoundingClientRect();
        const start=lane.getPointAtLength(0).matrixTransform(lane.getScreenCTM());
        maxGap=Math.max(maxGap,Math.hypot(start.x-box.left-box.width/2,start.y-box.top-box.height/2));
        poses.add(device.parentElement.getAttribute("transform"));
        moves.add(key("scenery-0").style.transform);
        captions.add(key("payload-"+i).querySelector("text").getScreenCTM().f);
        const bounds=lane.ownerSVGElement.getBoundingClientRect();
        const visible=[...lane.ownerSVGElement.querySelectorAll("text")].every(el=>{
          const b=el.getBoundingClientRect();
          return b.top>=bounds.top && b.bottom<=bounds.bottom && b.left>=bounds.left && b.right<=bounds.right;
        });
        if(visible && key("art-unit0_f-part").getAttribute("role")==="button")views++;
      }
      return {maxGap,views,poses:poses.size,moves:moves.size,captions:captions.size};
    };
    window.sampleSight=()=>{
      const samples=[];
      for(let i=1;i<=3;i++)for(let j=0;j<=24;j++){
        const p=j/24;
        flushSync(()=>root.render(<StudioView scene={sight} index={i} time={Math.min(p*2.5,1)}
          progress={p} interactive hold={()=>{}}/>));
        const item=id=>document.querySelector('[data-region="cue-'+i+'-art-'+id+'"]');
        const box=id=>item(id+"_p0").querySelector("path").getBoundingClientRect();
        const incident=item("incident").querySelector("line").getBoundingClientRect();
        const outgoing=item("transmitted-flow");
        const ray=outgoing.querySelector("line").getBoundingClientRect();
        const flag=box("flag"),base=box("base");
        samples.push({i,j,light:Number(getComputedStyle(outgoing).opacity),
          clearance:flag.top-incident.top,join:Math.abs(flag.bottom-base.top),
          error:Math.max(Math.abs(incident.left-box("led").right),Math.abs(ray.right-box("sensor").left),
            Math.abs(ray.left-flag.left),Math.abs(incident.right-flag.left))});
      }
      return samples;
    };
    const axes=${JSON.stringify(spatialFilm(crossSlide))};
    const indexed=${JSON.stringify(spatialFilm(namedRecess(),undefined,questions.detent))};
    const stylus=${JSON.stringify(spatialFilm({title:"Profile gauge",steps:["Left","Moving","Higher","Right"],rig:{
      actors:[
        {id:"plate",box:[80,100,280,90],parts:[{path:"M0 80 L100 0 V100 H0 Z",color:"#aeb"}]},
        {id:"stylus",label:"Rounded probe",box:[100,20,24,50],centers:[[120,40],[180,40],[240,40],[300,40]],
          parts:[{path:"M0 0 H100 V60 L50 100 L0 60 Z",color:"#df3"}]}
      ],constraints:[{kind:"surface",actor:"stylus",target:"plate",side:"top",gaps:[0,0,0,0]}]
    }},undefined,questions.stylus))};
    window.sampleProfiles=detent=>[0,1,2,3].map(i=>{
      flushSync(()=>root.render(<StudioView scene={detent?indexed:stylus} index={i} time={1}
        progress={1} interactive hold={()=>{}}/>));
      return {profiles:(${inspectProfile.toString()})(i),seats:detent?(${inspectSeat.toString()})(i):[]};
    });
    window.probeLabels=()=>{
      const clearance=[];
      for(let i=1;i<=3;i++)for(let j=0;j<=24;j++){
        const p=j/24;
        flushSync(()=>root.render(<StudioView scene={stylus} index={i} time={Math.min(p*2.5,1)}
          progress={p} interactive hold={()=>{}}/>));
        const bounds=(key,tag)=>document.querySelector('[data-region="cue-'+i+'-art-'+key+'"] '+tag).getBoundingClientRect();
        const label=bounds("stylus_name","text"),plate=bounds("plate_p0","path"),tip=bounds("stylus_p0","path");
        clearance.push(Math.min(...[plate,tip].map(b=>Math.max(b.top-label.bottom,label.top-b.bottom,
          b.left-label.right,label.left-b.right))));
      }
      return clearance;
    };
    window.sampleSeats=()=>[0,1,2,3].map(i=>{
      flushSync(()=>root.render(<StudioView scene={indexed} index={i} time={1}
        progress={1} interactive hold={()=>{}}/>));
      return (${inspectSeat.toString()})(i);
    });
    window.sampleIntersection=()=>{
      let max=0,count=0;
      for(let i=1;i<=3;i++)for(let j=0;j<=24;j++){
        const p=j/24;
        flushSync(()=>root.render(<StudioView scene={axes} index={i} time={Math.min(p*2.5,1)}
          progress={p} interactive hold={()=>{}}/>));
        const mid=id=>{
          const box=document.querySelector('[data-region="cue-'+i+'-art-'+id+'_p0"] path').getBoundingClientRect();
          return [box.left+box.width/2,box.top+box.height/2];
        };
        const [x,y]=mid("head"),[u,v]=mid("tip");
        max=Math.max(max,Math.abs(x-mid("col")[0]),Math.abs(y-mid("row")[1]),Math.abs(u-x),Math.abs(v-y));
        count++;
      }
      return {max,count};
    };
    window.sampleShutter=()=>{
      const samples=[];
      for(let i=1;i<=3;i++)for(let j=0;j<=24;j++){
        const p=j/24;
        flushSync(()=>root.render(<StudioView scene={gateScene} index={i} time={Math.min(p*2.5,1)}
          progress={p} interactive hold={()=>{}}/>));
        const part=id=>document.querySelector('[data-region="cue-'+i+'-art-'+id+'"]');
        const bounds=id=>part(id+"_p0").querySelector("path").getBoundingClientRect();
        const bin=bounds("bin"),gate=bounds("gate"),handle=bounds("handle");
        const particle=part("drop0-flow"),drop=particle.querySelector("circle").getBoundingClientRect();
        const viewport=particle.ownerSVGElement.getBoundingClientRect();
        samples.push({i,j,falling:Number(getComputedStyle(particle).opacity)>.5,
          visiblePath:drop.bottom<=viewport.bottom && clearOfNames(i,drop),
          clear:drop.right<gate.left,seat:Math.abs(bin.bottom-gate.top),
          depth:(drop.bottom-bin.bottom)/bin.width,
          pin:Math.abs((handle.top+handle.bottom-gate.top-gate.bottom)/2),
          attached:Math.abs(handle.left-gate.right)});
      }
      return samples;
    };
    window.sampleValve=()=>{
      const samples=[];
      for(let i=1;i<=3;i++)for(let j=0;j<=24;j++){
        const p=j/24;
        flushSync(()=>root.render(<StudioView scene={valve} index={i} time={Math.min(p*2.5,1)}
          progress={p} interactive hold={()=>{}}/>));
        const shape=id=>document.querySelector('[data-region="cue-'+i+'-art-'+id+'"] path');
        const [seat,plug,cap]=["seat","plug","cap"].map(id=>shape(id+"_p0").getBoundingClientRect());
        const spring=shape("joint-0");
        const [a,b]=[0,spring.getTotalLength()].map(s=>spring.getPointAtLength(s).matrixTransform(spring.getScreenCTM()));
        const pulse=document.querySelector('[data-region="cue-'+i+'-art-pulse-flow"]');
        const box=pulse.querySelector("circle").getBoundingClientRect();
        const x=box.left+box.width/2,y=box.top+box.height/2;
        const clear=box.right<=plug.left || box.left>=plug.right || box.bottom<=plug.top || box.top>=plug.bottom;
        samples.push({i,j,clear,visible:Number(getComputedStyle(pulse).opacity)>.9,
          readable:clearOfNames(i,spring.getBoundingClientRect()),
          before:x<seat.left,between:x>seat.right && x<plug.left,
          beyond:x>plug.right && x<cap.left,aside:y<plug.top || y>plug.bottom,
          gap:(plug.left-seat.right)/seat.width,
          error:Math.max(Math.abs(a.x-plug.right),Math.abs(b.x-cap.left),
            Math.abs(a.y-plug.top-plug.height/2),Math.abs(b.y-cap.top-cap.height/2))});
      }
      return samples;
    };
    window.sampleSlides=()=>{
      const samples=[];
      for(const {scene,task} of slides)for(let i=1;i<=3;i++)for(let j=0;j<=24;j++){
        const p=j/24;
        flushSync(()=>root.render(<StudioView scene={scene} index={i} time={Math.min(p*2.5,1)}
          progress={p} interactive hold={()=>{}}/>));
        samples.push({task,i,j,...(${inspectSlide.toString()})({i,task})});
      }
      return samples;
    };
    const jaws=${JSON.stringify(spatialFilm(opposedFilm,undefined,questions.gripper))};
    window.sampleJaws=(i,p)=>{
      flushSync(()=>root.render(<StudioView scene={jaws} index={i} time={Math.min(p*2.5,1)}
        progress={p} interactive hold={()=>{}}/>));
      const rect=id=>document.querySelector('[data-region="cue-'+i+'-art-'+id+'_p0"] path').getBoundingClientRect();
      const [left,right,work,child]=["west","east","piece","stripe"].map(rect);
      const scale=work.width/80;
      return [(work.left-left.right)/scale,(right.left-work.right)/scale,(child.left-left.left)/scale];
    };
    const inclines=${JSON.stringify(["left","right"].map(direction=>spatialFilm({...inclineFixture,
      incline:{...inclineFixture.incline,direction}},undefined,questions.wedge)))};
    window.sampleIncline=(side,i,p)=>{
      flushSync(()=>root.render(<StudioView scene={inclines[side]} index={i} time={Math.min(p*2.5,1)}
        progress={p} interactive hold={()=>{}}/>));
      return (${inspectIncline.toString()})(i);
    };
    const drives=${JSON.stringify(["belt","friction"].map(k=>spatialFilm(driveFixture,undefined,questions[k])))};
    drives.push(${JSON.stringify(spatialFilm(diagonalBelt,undefined,questions.belt))});
    window.driveAt=(kind,p)=>flushSync(()=>root.render(<StudioView scene={drives[kind]} index={2}
      time={Math.min(p*2.5,1)} progress={p} interactive hold={()=>{}}/>));
    window.flowAt=(i,p)=>flushSync(()=>root.render(<StudioView scene={${JSON.stringify(spatialFilm(chamberFilm))}} index={i}
      time={Math.min(p*2.5,1)} progress={p} interactive hold={()=>{}}/>));
    window.gateAt=p=>flushSync(()=>root.render(<StudioView scene={${JSON.stringify(gate)}} index={1}
      time={Math.min(p*2.5,1)} progress={p} interactive hold={()=>{}}/>));
    const plan=timeline([{id:"film",stage:data,storageKey:"film"}]);
    root.render(<StageGroup plan={plan}><LiveStage stage={data} interactive/></StageGroup>);
    window.showSuspension=()=>{
      const next=${JSON.stringify(suspension)};
      const rig=timeline([{id:"rig",stage:next,storageKey:"rig"}]);
      root.render(<StageGroup key="rig" plan={rig}><LiveStage stage={next} interactive/></StageGroup>);
    };
  `},
  jsx:"automatic",bundle:true,write:false,outdir:"out",define:{"process.env.NODE_ENV":'"production"'}
});
const browser=await chromium.launch({channel:"msedge",headless:true});
try{
  const page=await browser.newPage({viewport:{width:1160,height:740},reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("https://fixture.invalid/**",r=>r.fulfill({contentType:"text/html",body:'<style>body{margin:0}#root{height:580px}</style><div id="root"></div>'}));
  await page.goto("https://fixture.invalid/");
  for(const file of bundle.outputFiles){
    if(file.path.endsWith(".css"))await page.addStyleTag({content:file.text});
    else if(file.path.endsWith(".js"))await page.addScriptTag({content:file.text});
  }
  {
    assert.deepEqual(await page.evaluate(()=>window.pixelProbe()),
      ["pixels:pass:2","pixels:frozen:2:2","pixels:covered:2:1","pixels:pass:2",
       "pixels:pass:2","pixels:vanes:2:1","pixels:vanes:2:1","pixels:vanes:2:1","pixels:pass:2","pixels:wheel:2:1",
       "pixels:vanes:2:2","pixels:subject:2:2","pixels:pass:2"]);
    assert.deepEqual(await page.evaluate(()=>window.portProbe()),
      Array(3).fill({verdict:"pixels:pass:5",clear:true,walls:true}));
    const [start,end,rewound,old,...paint]=await page.evaluate(()=>window.materialProbe());
    assert.equal(paint[0][0][0],1);
    assert.ok(paint.slice(1).every(([first])=>first[0]>1));
    assert.equal(new Set(paint.map(p=>p[0].join())).size,4);
    for(const [a,b,c] of paint){
      assert.deepEqual(a,c);
      assert.ok(a[1]-b[1]>25);
    }
    assert.deepEqual(start,rewound);
    assert.deepEqual(start.slice(0,2),[3,5]);
    assert.ok(start[3] && end[3]);
    assert.notEqual(start[2],end[2]);
    assert.equal(old[0],0);
  }
  const stage=page.locator(".live-stage[data-film]");
  await stage.waitFor();
  const area=stage.locator(".stage-area");
  await area.press("ArrowRight");
  const core=stage.locator('[data-region="cue-1-art-core_0"]');
  await core.waitFor();
  const atRest=await core.evaluate(e=>e.parentElement.getAttribute("transform"));
  await core.press("Enter");
  assert.equal(await stage.getAttribute("data-running"),"false");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(()=>{
    window.positions=[];
    function measure(){
      const dot=document.querySelector('[data-region="cue-1-art-guide-flow"] circle');
      const pipe=document.querySelector('[data-region="cue-1-art-guide-pipe"] path');
      if(dot && pipe){
        const p=new DOMPoint(dot.cx.baseVal.value,dot.cy.baseVal.value)
          .matrixTransform(dot.getScreenCTM()).matrixTransform(pipe.getScreenCTM().inverse());
        window.positions.push({x:p.x,y:p.y,onPipe:pipe.isPointInStroke(p)});
      }
      if(window.positions.length<120 && dot)requestAnimationFrame(measure);
    }
    measure();
  });
  await page.locator(".stage-play").click();
  await page.waitForFunction(()=>document.querySelector("[data-film]")?.dataset.running==="true");
  await page.waitForTimeout(380);
  const moving=await core.evaluate(e=>e.parentElement.getAttribute("transform"));
  assert.notEqual(moving,atRest);
  await core.dispatchEvent("pointerdown");
  await page.waitForFunction(()=>document.querySelector("[data-film]")?.dataset.running==="false");
  const frozen=await core.evaluate(e=>e.parentElement.getAttribute("transform"));
  await page.waitForTimeout(160);
  assert.equal(await core.evaluate(e=>e.parentElement.getAttribute("transform")),frozen);
  const points=await page.evaluate(()=>window.positions);
  assert.ok(points.length>2 && points.every(p=>p.onPipe));
  assert.ok(points.some(p=>Math.abs(p.x-points[0].x)>1 || Math.abs(p.y-points[0].y)>1));
  await page.getByRole("button",{name:"Cue 4",exact:true}).click();
  await stage.locator('[data-region="cue-3-trace0"]').waitFor();
  const rotation=await stage.locator('[data-region="cue-3-art-arm_0-spin"]').evaluate(el=>{
    const matrix=el.parentElement.getScreenCTM().inverse().multiply(el.getScreenCTM());
    const pivot=new DOMPoint(444,80).matrixTransform(matrix);
    return [matrix.a,pivot.x,pivot.y].map(Math.round);
  });
  assert.deepEqual(rotation,[-1,444,80]);
  for(const width of [1160,560]){
    await page.setViewportSize({width,height:740});
    const boxes=await stage.evaluate(el=>{
      const box=s=>[...el.querySelectorAll(s)].map(n=>n.getBoundingClientRect());
      const svg=el.querySelector("svg").getBoundingClientRect();
      const labels=box('[data-region^="cue-3-v-"]');
      return {labels:labels.length,clear:box('[data-region^="cue-3-art-"]').every(b=>
        b.left>=svg.left && b.right<=svg.right && b.top>=svg.top && b.bottom<=svg.bottom &&
        labels.every(l=>l.top>b.bottom || l.bottom<b.top || l.left>b.right || l.right<b.left))};
    });
    assert.deepEqual(boxes,{labels:2,clear:true});
  }
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.evaluate(()=>window.showSuspension());
  await page.locator('[data-region="cue-0-art-load_p0"]').waitFor();
  for(let i=0;i<4;i++){
    await page.getByRole("button",{name:"Cue "+(i+1),exact:true}).press("Enter");
    const rod=page.locator('[data-region="cue-'+i+'-art-joint-0"] line');
    // A vertical SVG line has a zero-width geometry box even with a stroke.
    await rod.waitFor({state:"attached"});
    const rotor=await page.evaluate(i=>{
      const read=(id,tag)=>document.querySelector('[data-region="cue-'+i+'-art-'+id+'"] '+tag);
      const center=el=>new DOMPoint(el.cx.baseVal.value,el.cy.baseVal.value).matrixTransform(el.getScreenCTM());
      const a=center(read("pin-0","circle")),b=center(read("wheel_hub","circle"));
      const matrix=read("wheel_r4","path").getScreenCTM();
      return {gap:Math.hypot(a.x-b.x,a.y-b.y),angle:Math.atan2(matrix.b,matrix.a)*180/Math.PI};
    },i);
    assert.ok(rotor.gap<.1 && Math.abs(rotor.angle-[0,90,90,20][i])<.01);
    assert.equal(await rod.evaluate((line,i)=>line.getBoundingClientRect().height>0 &&
      getComputedStyle(line).stroke!=="none" && ["support","load"].every((id,k)=>{
      const path=document.querySelector('[data-region="cue-'+i+'-art-'+id+'_p0"] path');
      const pt=line.getPointAtLength(k*line.getTotalLength()).matrixTransform(line.getScreenCTM())
        .matrixTransform(path.getScreenCTM().inverse());
      return path.isPointInFill(new DOMPoint(pt.x,pt.y+(k ? .1 : -.1)));
    }),i),true);
  }
  // Deliberately delay the local voice. No motion may leak out while
  // waiting, and a paused word must resume without restarting the cue.
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(()=>{
    window.utterances=[];
    Object.defineProperty(window,"speechSynthesis",{value:Object.assign(new EventTarget(),{
      getVoices:()=>[{localService:true,lang:navigator.language}],
      speak:u=>window.utterances.push(u),cancel:()=>{}
    })});
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  });
  await page.getByRole("button",{name:"Voice off"}).click();
  const toggle=page.locator(".cinematic .stage-play");
  await toggle.click();
  await page.waitForFunction(()=>window.utterances.length===1);
  await page.waitForTimeout(250);
  const rigStage=page.locator(".live-stage");
  assert.equal(await rigStage.getAttribute("data-progress"),"0");
  await page.evaluate(()=>{
    window.utterances[0].onstart();
    window.utterances[0].onboundary({name:"word",charIndex:3});
  });
  await page.waitForFunction(()=>Number(document.querySelector(".live-stage").dataset.progress)>.025);
  await toggle.click();
  const held=await rigStage.getAttribute("data-progress");
  await toggle.click();
  await page.waitForFunction(()=>window.utterances.length===2);
  assert.equal(await page.evaluate(()=>window.utterances[1].text),"rest");
  await page.evaluate(()=>window.utterances[0].onend());
  assert.equal(await rigStage.getAttribute("data-progress"),held);
  await page.evaluate(()=>window.utterances[1].onerror());
  await page.getByText(/Local voice unavailable/).waitFor();
  await page.waitForFunction(p=>Number(document.querySelector(".live-stage").dataset.progress)>Number(p),held);
  const samples=await page.evaluate(()=>Array.from({length:25},(_,i)=>{
    window.gateAt(i/24);
    const part=id=>document.querySelector('[data-region="cue-1-art-'+id+'"]');
    const pin=part("pin-0"),label=part("arm_name");
    const transform=pin.getScreenCTM().inverse().multiply(label.getScreenCTM());
    const box=label.getBBox();
    const center=new DOMPoint(box.x+box.width/2,box.y+box.height/2).matrixTransform(transform);
    const path=part("arm_p0").querySelector("path");
    const relative=path.getScreenCTM().inverse().multiply(label.getScreenCTM());
    const clear=[0,.5,1].every(u=>[0,.5,1].every(v=>!path.isPointInFill(
      new DOMPoint(box.x+u*box.width,box.y+v*box.height).matrixTransform(relative))));
    const rider=part("rider_p0").querySelector("path"),surface=part("surface_p0").querySelector("path");
    const hull=rider.getBoundingClientRect();
    const gap=surface.getBoundingClientRect().top-hull.bottom;
    const atWater=new DOMPoint(hull.x+hull.width/2,hull.bottom+.1).matrixTransform(surface.getScreenCTM().inverse());
    return {x:center.x,y:center.y,angle:transform.b,clear,travel:rider.getBBox().x,
      grounded:Math.abs(gap)<.1 && surface.isPointInFill(atWater)};
  }));
  assert.ok(samples.every(s=>s.clear && Math.abs(s.angle)<.001));
  assert.ok(samples.every(s=>s.grounded));
  assert.ok(samples[0].y-samples.at(-1).y>40);
  assert.ok(Math.abs(samples[12].travel-(samples[0].travel+samples.at(-1).travel)/2)<.05);
  const transit=await page.evaluate(()=>{
    let count=0;
    for(let i=1;i<=3;i++)for(let j=0;j<=32;j++){
      window.flowAt(i,j/32);
      const shape=id=>document.querySelector('[data-region="cue-'+i+'-art-'+id+'"] path');
      const marker=shape("tracer_p0").getBoundingClientRect();
      const center=new DOMPoint(marker.x+marker.width/2,marker.y+marker.height/2);
      const trail=shape("flow-trail");
      const tip=trail.getPointAtLength(trail.getTotalLength()).matrixTransform(trail.getScreenCTM());
      if(Math.hypot(center.x-tip.x,center.y-tip.y)<.2 &&
        ["casing_p0","outlet_p0"].map(shape).some(p=>p.isPointInFill(center.matrixTransform(p.getScreenCTM().inverse()))))count++;
    }
    return count;
  });
  assert.equal(transit,99);
  const drives=await page.evaluate(()=>{
    const measurements=[];
    for(let kind=0;kind<2;kind++)for(let i=0;i<=24;i++){
      window.driveAt(kind,i/24);
      const get=id=>document.querySelector('[data-region="cue-2-art-'+id+'"] path');
      const [a,b]=["driver_p0","driven_p0"].map(id=>{
        const path=get(id),box=path.getBBox(),m=path.getScreenCTM();
        const point=new DOMPoint(box.x+box.width/2,box.y+box.height/2).matrixTransform(m);
        return {x:point.x,y:point.y,r:box.width/2*Math.hypot(m.a,m.b),angle:Math.atan2(m.b,m.a)};
      });
      const belt=get("belt");
      const distance=Math.hypot(a.x-b.x,a.y-b.y);
      const contact=kind?!belt && Math.abs(distance-a.r-b.r)<.6:
        !!belt && [a,b].every(c=>{
          const gap=Array.from({length:129},(_,k)=>{
            const p=belt.getPointAtLength(k*belt.getTotalLength()/128).matrixTransform(belt.getScreenCTM());
            return Math.hypot(p.x-c.x,p.y-c.y)-c.r;
          });
          return Math.min(...gap)>-.6 && gap.filter(x=>Math.abs(x)<.6).length>5;
        });
      measurements.push({contact,error:Math.abs(a.angle*38-(kind?-1:1)*b.angle*64)});
    }
    return measurements;
  });
  assert.equal(drives.length,50);
  assert.ok(drives.every(d=>d.contact && d.error<.02));
  const clearLabels=await page.evaluate(()=>{
    window.driveAt(2,.5);
    const belt=document.querySelector('[data-region="cue-2-art-belt"] path');
    const labels=["driver","driven"].map(id=>
      document.querySelector('[data-region="cue-2-art-'+id+'_name"] text')?.getBoundingClientRect());
    const matrix=belt.getScreenCTM(),length=belt.getTotalLength();
    return labels.map(box=>!!box && Array.from({length:513},(_,i)=>{
      const {x,y}=belt.getPointAtLength(length*i/512).matrixTransform(matrix);
      return x<box.left-3 || x>box.right+3 || y<box.top-3 || y>box.bottom+3;
    }).every(Boolean));
  });
  assert.deepEqual(clearLabels,[true,true]);
  const storyAt=(i,p=1)=>page.evaluate(([i,p])=>window.sampleStory(i,p),[i,p]);
  const wide=await storyAt(0),section=await storyAt(1),close=await storyAt(2);
  assert.equal(wide.active,null);
  assert.equal(section.active,"button");
  assert.ok(section.filled && close.filled);
  assert.equal(section.shell,"none");
  assert.notEqual((await storyAt(1,.45)).pose,section.pose);
  assert.ok(close.header && close.clip==="hidden" && close.scale>3);
  const middle=await storyAt(2,.4);
  assert.ok(middle.scale>section.scale && middle.scale<close.scale);
  assert.notEqual(middle.path,section.path);
  assert.notEqual(middle.path,close.path);
  assert.ok((await storyAt(3)).width>close.width);
  assert.equal((await storyAt(4)).path,close.path);
  assert.deepEqual(await storyAt(2),close);
  const orbit=[];
  for(let i=0;i<=48;i++)orbit.push(await page.evaluate(t=>window.attachedAt(t),i/48));
  assert.ok(orbit.every(s=>s.wire && Math.abs(s.r-orbit[0].r)<.03 &&
    Math.hypot(s.cx-orbit[0].cx,s.cy-orbit[0].cy)<.03));
  assert.ok(orbit.some(s=>s.x< -30) && orbit.at(-1).x>30);
  const reads=await page.evaluate(()=>window.readerProbe());
  const transitions=reads.slice(1).filter((sample,i)=>sample.visible!==reads[i].visible).length;
  assert.equal(transitions,20);
  assert.ok(reads.every(s=>Math.abs(s.radius-reads[0].radius)<.04 &&
    Math.hypot(s.x-reads[0].x,s.y-reads[0].y)<.04));
  const spaces=await page.evaluate(()=>[2,3].flatMap(i=>Array.from({length:49},(_,n)=>window.clearanceAt(i,n/48))));
  assert.ok(spaces.every((s,i)=>s>3.98 && (!i || s<=spaces[i-1]+.02)),JSON.stringify(spaces));
  assert.ok(Math.abs(spaces.at(-1)-4)<.02);
  const gaps=await page.evaluate(()=>Array.from({length:49},(_,k)=>window.gapAt(k/48)));
  assert.ok(gaps.every(g=>g>-.02) && gaps.slice(28,37).every(g=>Math.abs(g)<.02),JSON.stringify(gaps));
  assert.ok(Math.abs(gaps[0]-131)<.02 && Math.abs(gaps.at(-1)-131)<.02);
  const sequence=await page.evaluate(()=>[1,2,3].flatMap(i=>Array.from({length:49},(_,k)=>window.gapAt(k/48,i))));
  assert.ok(sequence.every(s=>s.gap>-.02));
  assert.ok(sequence.every(s=>Math.abs(s.joint)<.02 && s.round && Math.abs(s.aspect-1)<.01));
  assert.ok(sequence.slice(0,49+28).every(s=>s.opacity===0));
  assert.ok(sequence.slice(49+36).every(s=>s.opacity===1));
  assert.ok(sequence.slice(49+28,98).every(s=>Math.abs(s.gap)<.02));
  assert.ok(Math.abs(sequence.at(-1).gap-131)<.02);
  for(const kind of [0,1]){
    const states=[];
    for(let n=0;n<=96;n++){
      const i=Math.max(1,Math.ceil(n/24));
      await page.evaluate(args=>window.rotaryAt(...args),[kind,i,n/24-i+1]);
      const s=await page.evaluate(inspectRotary);
      assert.ok(s.contact && s.attached && s.slot===!!kind,JSON.stringify({kind,n,s}));
      assert.ok(Math.abs(Math.sin((s.angle-360*n/96)*Math.PI/360))<.001);
      states.push(s);
    }
    for(const key of ["head","rod"])assert.ok(states.every(s=>Math.abs(s[key]-states[0][key])<.05));
    assert.ok(states[0].slide-states[48].slide>20 && Math.abs(states[24].slip-states[72].slip)>20);
    assert.ok(Math.abs(states[0].slide-states[96].slide)<.05);
    await page.evaluate(()=>document.querySelector('[data-region$="-story-shoe"]').style.transform="translate(7px,8px)");
    assert.equal((await page.evaluate(inspectRotary)).contact,false);
    await page.evaluate(k=>window.rotaryAt(k,3,.5),kind);
    await page.evaluate(()=>document.querySelector('[data-region$="-story-head"]').style.transform="translate(110px,80px)");
    assert.equal((await page.evaluate(inspectRotary)).attached,false);
  }
  const thickness=[];
  for(let j=0;j<=24;j++){
    await page.evaluate(t=>window.compressionAt(2,t),j/24);
    const result=await page.evaluate(inspectCompression);
    assert.ok(result.worst<.35 && result.hatching===2 && result.subject,JSON.stringify(result));
    assert.equal(result.label,"Rubber gasket");
    thickness.push(result.thickness);
  }
  assert.ok(thickness.at(-1)<.8*thickness[0] && thickness.every((v,i)=>!i || v<=thickness[i-1]+.02));
  await page.evaluate(()=>document.querySelector('[data-region$="-story-lower"]').style.transform="translateY(45px)");
  assert.ok((await page.evaluate(inspectCompression)).worst>44);
  const lensStats=await page.evaluate(()=>window.sampleRelay());
  assert.ok(lensStats.maxGap<.1 && lensStats.poses>10 && lensStats.moves>5 &&
    lensStats.views===50 && lensStats.captions===1,JSON.stringify(lensStats));
  const positions=await page.evaluate(()=>window.sampleIntersection());
  const seats=await page.evaluate(()=>window.sampleSeats());
  assert.ok(seatCycle(seats),JSON.stringify(seats));
  for(const task of ["detent","stylus"]){
    const observations=await page.evaluate(d=>window.sampleProfiles(d),task==="detent");
    assert.ok(roundedContact(observations,task),JSON.stringify(observations));
    assert.ok(roundedContact(observations,task,false,true),JSON.stringify(observations));
    if(task==="stylus")assert.ok(roundedContact(observations,task,true));
  }
  assert.equal(positions.count,75);
  const clearance=await page.evaluate(()=>window.probeLabels());
  assert.equal(clearance.length,75);
  assert.ok(Math.min(...clearance)>0,"minimum moving label clearance "+Math.min(...clearance));
  assert.ok(positions.max<.35,JSON.stringify(positions));
  const sight=await page.evaluate(()=>window.sampleSight());
  assert.equal(sight.length,75);
  for(const s of sight){
    assert.ok(s.join<.35 && s.error<.35,JSON.stringify(s));
    if(s.clearance<-.1)assert.equal(s.light,0);
    if(s.i===2 || s.j===12)assert.equal(s.light,0);
    if(s.i===1 && s.j===0 || s.i===3 && s.j===24)assert.equal(s.light,1);
  }
  const valveSamples=await page.evaluate(()=>window.sampleValve());
  const grain=await page.evaluate(()=>window.sampleShutter());
  assert.equal(grain.length,75);
  let depth=0;
  for(const s of grain){
    assert.ok(s.seat<.35 && s.pin<.35 && s.attached<.35,JSON.stringify(s));
    assert.equal(s.falling,s.i===2 && s.j>1);
    if(s.falling){
      assert.ok(s.visiblePath && s.clear && s.depth>depth,JSON.stringify(s));
      depth=s.depth;
    }
  }
  assert.equal(valveSamples.length,75);
  for(const s of valveSamples){
    assert.ok(s.readable,JSON.stringify(s));
    assert.equal(s.visible,s.i===2);
    if(s.visible){
      assert.ok(s.clear,JSON.stringify(s));
      if(!s.j)assert.ok(s.before);
      if(s.j===8 || s.j===16)assert.ok(s.between);
      if(s.j===24)assert.ok(s.beyond && s.aside);
    }
    assert.ok(s.error<.35 && s.gap>=-.003,JSON.stringify(s));
    if(s.i===2 || s.i===1 && s.j===24 || s.i===3 && s.j===0)assert.ok(s.gap>1);
    if(s.i===1 && s.j===0 || s.i===3 && s.j===24)assert.ok(Math.abs(s.gap)<.003);
  }
  const driveSamples=await page.evaluate(()=>window.sampleSlides());
  assert.equal(driveSamples.length,375);
  for(const s of driveSamples){
    assert.ok(s.seated,JSON.stringify(s));
    if(s.i===2)assert.ok(s.gaps.every(g=>Math.abs(g-(s.task==="solenoid"?18/76:0))<.003));
    if(s.i===1 && s.j===0 || s.i===3 && s.j===24)assert.ok(s.gaps.every(g=>g>.5));
  }
  const jaws=await page.evaluate(()=>{
    const samples=[];
    for(let i=1;i<=3;i++)for(let j=0;j<=24;j++)samples.push(window.sampleJaws(i,j/24));
    return samples;
  });
  assert.equal(jaws.length,75);
  for(const [a,b,d] of jaws)
    assert.ok(a>=-.05 && Math.abs(a-b)<.05 && Math.abs(d-12)<.05,JSON.stringify({left:a,right:b,offset:d}));
  assert.ok(jaws.slice(24,51).every(([a])=>Math.abs(a)<.05));
  assert.ok(jaws[0][0]>49 && jaws.at(-1)[0]>49);
  const contacts=await page.evaluate(()=>{
    const readings=[];
    for(const side of [0,1])for(let i=1;i<=3;i++)for(let j=0;j<=24;j++)
      readings.push(window.sampleIncline(side,i,j/24));
    return readings;
  });
  assert.equal(contacts.length,150);
  assert.ok(contacts.every(c=>c?.round && c.tangent && c.guided));
  assert.ok(Math.abs(contacts[0].offset-contacts[49].offset)>1);
  const stream=await page.evaluate(()=>{
    const readings=[];
    for(const side of [0,1])for(let i=1;i<=3;i++)for(let j=0;j<=24;j++)
      readings.push(window.samplePassage(side,i,j/24));
    return readings;
  });
  assert.equal(stream.length,150);
  assert.ok(stream.every(p=>p?.clear && p.mounted));
  for(const start of [0,75]){
    assert.ok(stream[start].closed && stream[start+74].closed && !stream[start+25].closed);
    assert.equal(stream[start+25].side,-stream[start+49].side);
  }
  assert.deepEqual(errors,[]);
  console.log("Camera, keyboard seek, moving hit pause, evidence, cable contact and bearing alignment passed. Route samples:",points.length);
}finally{await browser.close();}
