import test from "node:test";
import assert from "node:assert/strict";
import {evaluationVariant} from "../services/scene-controller/src/turn-policy.ts";
import {graphScore,coolingScore,readPair,viewScore,filmScore,motionScore,summarize,variants} from "../tools/evaluation/src/score.mjs";
import {assess} from "../tools/evaluation/src/quiz.mjs";
import {questions,intersectionCycle,seatCycle,roundedContact,singleDelivery} from "../tools/evaluation/src/score.mjs";

test("a moving profile must stay rounded and in contact on the same support",()=>{
  const samples=[0,1,2,3].map(i=>({profiles:[{id:"tip",x:i*20,y:90-i*5,rounded:true,supports:["bed"]}]}));
  assert.ok(roundedContact(samples,"stylus"));
  for(const frame of samples)frame.profiles[0].continuous=true;
  assert.ok(roundedContact(samples,"stylus",false,true));
  samples[2].profiles[0].continuous=false;
  assert.ok(!roundedContact(samples,"stylus",false,true));
  for(const change of [{rounded:false},{id:"replacement"},{supports:[]},{supports:["other"]},{y:120}]){
    const incorrect=structuredClone(samples);
    Object.assign(incorrect[1].profiles[0],change);
    assert.ok(!roundedContact(incorrect,"stylus"));
  }
});

test("engagement requires one visible tip, clearance and two distinct seats on the same stock",()=>{
  const cycle=[0,0,1,1].map((seat,i)=>[{seat,id:"pin",rail:"rack",engaged:i===0||i===3,clear:i===1||i===2}]);
  assert.ok(seatCycle(cycle));
  for(const [i,bad] of [[3,{seat:0}],[2,{clear:false}],[3,{engaged:false}],[1,{id:"other"}],[2,{rail:"other"}]]){
    const broken=structuredClone(cycle);
    Object.assign(broken[i][0],bad);
    assert.ok(!seatCycle(broken));
  }
});

test("a pen follows two bars by identity and returns on the last cue",()=>{
  const frames=[[10,10],[62,10],[62,48],[10,10]].map(([x,y])=>[
    ["art-a_p0",x-2,0,4,80,0],["art-b_p0",0,y-3,90,6,0],["art-c_p0",x-4,y-4,8,8,0]]);
  assert.equal(intersectionCycle(frames),true);
  const named=structuredClone(frames);
  for(const frame of named)frame[2][0]="art-c_f-nose";
  assert.ok(intersectionCycle(named));
  named[1][2][0]="art-c_f-other";
  assert.ok(!intersectionCycle(named));
  frames[2][2][2]+=10;
  assert.equal(intersectionCycle(frames),false);
  frames[2][2][2]-=10;
  frames[3][2][0]="art-replacement_p0";
  assert.equal(intersectionCycle(frames),false);
});
import {likelyModel} from "../services/scene-controller/src/simulation/model-guide.ts";
import {explicitModel} from "../services/scene-controller/src/simulation/explicit-model.ts";

test("distinguish deterministic rate laws from the general model and check each independently",()=>{
  for(const q of [questions.optics,questions.rotary,questions.battery,questions.buffer,questions.encoder]){
    assert.equal(likelyModel(q),true);
    assert.equal(!!explicitModel(q),[questions.optics,questions.rotary].includes(q));
    assert.equal(likelyModel(q+" Text only."),false);
  }
  assert.deepEqual(readPair("battery",["Delivered 8 Wh","Remaining 40 Wh"]),[40,8]);
  assert.deepEqual(readPair("buffer",["Packets sent 15","Buffer 11 packets"]),[11,15]);
  assert.deepEqual(readPair("buffer",["Packets Left 11 packets","Sent Total 15 packets"]),[11,15]);
  assert.deepEqual(readPair("encoder",["Encoded 12 MB","Raw input 48 MB"]),[48,12]);
  assert.deepEqual(readPair("encoder",["Encoded 12 KB","Raw input 48 MB"]),[]);
  const indices=[];
  assert.deepEqual(readPair("encoder",["Raw input 80 MB","Input consumed 16 MB","Encoded output 4 MB"],indices),[80,4]);
  assert.deepEqual(indices,[0,2]);
  assert.deepEqual(readPair("encoder",["Input consumed 16 MB","Encoded output 4 MB"]),[]);
  assert.deepEqual(readPair("lift",["Remaining 2 m","Height 4 m"]),[4,2]);
  assert.deepEqual(readPair("lift",["Height 6 m","Remaining distance 0 m"]),[6,0]);
  const values=[[96,0],[80,4],[64,8],[48,12]].map(pair=>[pair]);
  const traces=values.map(([[a,b]],i)=>[[i,200-a],[i,210-b]]);
  assert.equal(filmScore("encoder",values,traces).comparablePlots,true);
  traces.forEach((row,i)=>row[1][1]=210-i*32);
  assert.equal(filmScore("encoder",values,traces).comparablePlots,false);
  const buffer=[[20,0],[17,5],[14,10],[11,15]].map(r=>[r,r.slice()]);
  assert.equal(viewScore("buffer",buffer),true);
  buffer[2][1].reverse();
  assert.equal(viewScore("buffer",buffer),false);
  assert.deepEqual(readPair("battery",["Remaining energy 24 Wh","Delivered energy 24 Wh","Charge remaining 0.5","Elapsed time 3 h"]),[24,24]);
  const heights=values=>values.map(h=>[["art-cell_0",75,140-h,48,h,0]]);
  assert.equal(motionScore("battery",heights([120,100,80,60])).dischargeProfile,true);
  assert.equal(motionScore("battery",heights([120,81,42,3])).dischargeProfile,false);
  assert.equal(likelyModel("How does an optical filter work?"),false);
  assert.deepEqual(readPair("rotary",["Remaining angle 120°","Angle 60 deg"]),[60,120]);
  assert.deepEqual(readPair("optics",["Absorbed 70 mW","Transmitted 10 mW"]),[10,70]);
  assert.deepEqual(readPair("optics",["Absorbed 70 MW","Transmitted 10 mW"]),[]);
  const samples=[0,60,120,180].map(a=>[["art-arm_0-spin",20,30,60,10,a],
    ["art-arm_1",22,32,10,10,0],["art-gauge0_0",100,10,20,20,0]]);
  const result=motionScore("rotary",samples);
  assert.equal(result.artLayers,1);
  assert.equal(result.rotatingMarks,1);
  assert.equal(result.angleMatched,true);
  samples[1][0][5]=-60;
  assert.equal(motionScore("rotary",samples).angleMatched,false);
});

const trial={id:"first",task:"graph",version:"test",model:"fixture",variant:"director",
  outcome:"scene",elapsedMs:1000,openingMs:null,sceneMs:800,commitMs:770,
  input:100,output:30,calls:1,specialist:"none",customMotion:null,correct:true,cues:3};

test("storyboard coverage distinguishes playback, magnification and actual changes to parts",()=>{
  const observed={...trial,task:"sealStory",correct:null,customMotion:false,spatialCamera:true,
    playbackVerified:true,storyParts:5,storyViews:3,storyPlayed:3,storyAnimated:0,storyRedraws:2,
    storyFormChanges:1,storySolids:4,storyZoomPct:245};
  const check=change=>summarize({trials:[{...observed,...change}]});
  assert.doesNotThrow(()=>check({}));
  assert.doesNotThrow(()=>check({storyAnimated:1,customMotion:true}));
  assert.doesNotThrow(()=>check({twoFaceContact:true,compressed:true}));
  assert.throws(()=>check({twoFaceContact:false,compressed:true}));
  assert.throws(()=>check({twoFaceContact:true,compressed:true,task:"speakerStory"}));
  assert.throws(()=>check({rotaryCycle:true}));
  assert.throws(()=>check({task:"camStory",rotaryCycle:true}));
  for(const change of [{customMotion:true},{storyAnimated:4},{storyViews:4},{storySolids:6},
    {storyFormChanges:3},{storyPlayed:undefined},{storyParts:undefined},{playbackVerified:false}])
    assert.throws(()=>check(change));
});

test("camera credit on a transfer requires an observed shared transform",()=>{
  const record={...trial,task:"servo",correct:null,playbackVerified:true,spatialActors:4,
    courierTravel:true,customMotion:true,spatialCamera:true,sceneryLayers:2};
  assert.throws(()=>summarize({trials:[record]}));
  assert.doesNotThrow(()=>summarize({trials:[{...record,sharedLens:true}]}));
  assert.throws(()=>summarize({trials:[{...record,sharedLens:true,sceneryLayers:5}]}));
});

test("one-way trials require a single unbroken painted path with no redelivery",()=>{
  const check=(...edges)=>singleDelivery(edges.map(edge=>({edge,transfer:true})));
  assert.ok(check([2,0],[0,3],[3,1]));
  assert.ok(!check([0,1],[1,2],[2,0]));
  assert.ok(!check([0,1],[1,2],[1,3],[3,2]));
  assert.ok(!check([0,1],[2,3]));
});

test("signal travel requires an observed actor and verified playback",()=>{
  const painted={...trial,task:"mesh",correct:null,spatialActors:3,matchedTransfers:3,articulatedParts:1,providerContactMs:100};
  assert.doesNotThrow(()=>summarize({trials:[painted]}));
  assert.throws(()=>summarize({trials:[{...painted,singleDelivery:true}]}));
  assert.throws(()=>summarize({trials:[{...painted,illustrationLayers:10}]}));
  assert.throws(()=>summarize({trials:[{...painted,detailMotion:true}]}));
  for(const change of [{providerContactMs:1300},{matchedTransfers:4},{articulatedParts:4},{articulatedParts:undefined}])
    assert.throws(()=>summarize({trials:[{...painted,...change}]}));
  const run={...trial,task:"servo",correct:null,courierTravel:true,customMotion:true,playbackVerified:true,spatialActors:3};
  assert.doesNotThrow(()=>summarize({trials:[run]}));
  for(const change of [{task:"encoder"},{playbackVerified:false},{spatialActors:0},{customMotion:false},{spatialCamera:true}])
    assert.throws(()=>summarize({trials:[{...run,...change}]}));
});

test("separate one-call scenes from recovered and unmetered outcomes",()=>{
  const retry={...trial,calls:2,retryCauses:[null,"arguments"]};
  assert.doesNotThrow(()=>summarize({trials:[retry]}));
  for(const retryCauses of [["length",null],[null,"secret"],[null,null],[null,"format",null]])
    assert.throws(()=>summarize({trials:[{...retry,retryCauses}]}));
  const group=summarize({trials:[{...trial,httpStatuses:[200]}]}).find(g=>g.trials);
  assert.equal(group.singleCallScenes,1);
  assert.equal(group.callsKnown,1);
  for(const row of [{...trial,calls:2,httpStatuses:[429,200]},{...trial,calls:null}]){
    const result=summarize({trials:[row]}).find(g=>g.trials);
    assert.equal(result.singleCallScenes,0);
    assert.equal(result.callsKnown,row.calls===null?0:1);
  }
  for(const httpStatuses of [[200,200],[777],["private"]])
    assert.throws(()=>summarize({trials:[{...trial,httpStatuses}]}));
});

test("drive and spring measurements cannot grant credit to unrelated trials or leak rejection text",()=>{
  const drive={...trial,task:"belt",correct:null,customMotion:true,turningAssemblies:2,driveContact:true,driveRatio:true};
  const check=t=>summarize({trials:[t]});
  assert.doesNotThrow(()=>check({...drive,drawingRejections:1,drawingIssues:["contact"]}));
  for(const issue of ["rect","rectschema","rectbounds","rectempty","head","housing","engraving","mount","palette","direction"])
    assert.doesNotThrow(()=>check({...drive,drawingRejections:1,drawingIssues:[issue]}));
  assert.throws(()=>check({...drive,drawingRejections:0,drawingIssues:["schema"]}));
  assert.throws(()=>check({...drive,drawingRejections:1,drawingIssues:["private fixture"]}));
  assert.throws(()=>check({...drive,driveRatio:undefined}));
  assert.throws(()=>check({...drive,task:"graph"}));
  assert.throws(()=>check({...drive,turningAssemblies:1}));
  assert.throws(()=>check({...trial,task:"solenoid",jointContacts:1,paintedEnds:2}));
  assert.doesNotThrow(()=>check({...trial,task:"checkvalve",jointContacts:2,paintedEnds:2,springCycle:true}));
  assert.doesNotThrow(()=>check({...trial,task:"interrupter"}));
  assert.doesNotThrow(()=>check({...trial,task:"interrupter",cues:4,beamCycle:true}));
  assert.doesNotThrow(()=>check({...trial,task:"interrupter",cues:4,beamCycle:true,apertureCycle:true,spatialActors:4,actorInks:6}));
  assert.throws(()=>check({...trial,task:"interrupter",cues:4,apertureCycle:true}));
  assert.throws(()=>check({...trial,actorInks:5}));
  assert.throws(()=>check({...trial,spatialActors:4,actorInks:"#fff"}));
  assert.throws(()=>check({...trial,task:"interrupter",cues:3,beamCycle:true}));
  assert.throws(()=>check({...trial,task:"press",cues:4,beamCycle:true}));
  assert.throws(()=>check({...trial,task:"checkvalve",jointContacts:2,paintedEnds:1,springCycle:true}));
  assert.throws(()=>check({...trial,task:"press",openFlow:true}));
  assert.throws(()=>check({...trial,task:"press",gateCycle:true}));
  assert.doesNotThrow(()=>check({...trial,task:"slidegate",gateCycle:true,cues:4}));
  assert.throws(()=>check({...trial,task:"checkvalve",openFlow:true,cues:3}));
  assert.doesNotThrow(()=>check({...trial,task:"checkvalve",openFlow:true,cues:4}));
  assert.throws(()=>check({...trial,travelGuides:2,spatialActors:1}));
  assert.throws(()=>check({...drive,task:"friction",beltLabelsClear:true}));
  assert.throws(()=>check({...trial,task:"wedge",roundRoller:false,guidedContact:true}));
  assert.throws(()=>check({...trial,task:"gripper",cues:4,driveSeated:false,travelVerified:true}));
  assert.throws(()=>check({...trial,task:"wedge",cues:4,driveSeated:true,travelVerified:true}));
  assert.doesNotThrow(()=>check({...trial,task:"press",cues:4,driveSeated:true,travelVerified:true}));
  assert.doesNotThrow(()=>check({...trial,task:"wedge",roundRoller:true,guidedContact:true}));
  assert.throws(()=>check({...trial,task:"damper",passageCycle:true}));
  assert.throws(()=>check({...trial,task:"wedge",cues:4,passageCycle:true}));
  assert.doesNotThrow(()=>check({...trial,task:"damper",cues:4,passageCycle:true}));
  assert.doesNotThrow(()=>check({...drive,beltLabelsClear:false}));
  assert.throws(()=>check({...trial,task:"solenoid",jointContacts:2,paintedEnds:1,springCycle:true}));
  assert.doesNotThrow(()=>check({...trial,task:"solenoid",jointContacts:2,paintedEnds:2,springCycle:true}));
});

test("camera-only and uninspected scenes do not earn playback or rotation credit",()=>{
  const input={...trial,task:"gate",correct:null,customMotion:false,spatialCamera:true};
  const verified={...input,id:"second",customMotion:true,turningAssemblies:1,bearingAligned:true,playbackVerified:true};
  const summary=summarize({trials:[input,verified]})[1];
  assert.equal(summary.scenes,2);
  assert.equal(summary.playbackVerified,1);
  assert.equal(summary.rotatingScenes,1);
  assert.equal(summary.alignedRotations,1);
  assert.throws(()=>summarize({trials:[{...verified,cues:1}]}));
  assert.throws(()=>summarize({trials:[{...input,uprightMovingLabel:true}]}));
  assert.doesNotThrow(()=>summarize({trials:[{...verified,task:"drawbridge",uprightMovingLabel:true,voiceStartMs:320}]}));
  assert.doesNotThrow(()=>summarize({trials:[{...verified,task:"conveyor",groundedCues:3}]}));
  assert.throws(()=>summarize({trials:[{...verified,groundedCues:4}]}));
  assert.throws(()=>summarize({trials:[{...verified,outletHit:true}]}));
  assert.doesNotThrow(()=>summarize({trials:[{...verified,task:"blower",outletHit:false}]}));
});

test("a transfer must conserve volume and keep the two tanks in the right order",()=>{
  const frames=[[10,1],[8,3],[6,5],[4,7]].map(([a,b])=>[
    readPair("transfer",["Tank B "+b+" L","Tank A "+a+" litres"]),
    readPair("transfer",["A "+a+" liters","B "+b+" L"])
  ]);
  assert.equal(viewScore("transfer",frames),true);
  const boxes=frames.map(([[a,b]])=>[["a",0,100-10*a,40,10*a],["b",90,100-10*b,40,10*b]]);
  assert.equal(motionScore("transfer",boxes).volumeProfiles,2);
  const bounded=boxes.map(pair=>[...pair,["a-well",0,0,40,100],["b-well",90,0,40,100]]);
  assert.equal(motionScore("transfer",bounded).containedProfiles,2);
  bounded[1][2][1]=9;
  assert.equal(motionScore("transfer",bounded).containedProfiles,1);
  assert.throws(()=>summarize({trials:[{...trial,containedProfiles:1}]}));
  assert.throws(()=>summarize({trials:[{...trial,rollingContacts:1}]}));
  assert.throws(()=>summarize({trials:[{...trial,routedMarkers:1}]}));
  const exposed=boxes.map(()=>["a","b"]);
  assert.equal(motionScore("transfer",boxes,exposed).selectableProfiles,2);
  exposed[2]=["b"];
  assert.equal(motionScore("transfer",boxes,exposed).selectableProfiles,1);
  for(const [a] of boxes){a[2]+=36;a[4]-=36;}
  assert.equal(motionScore("transfer",boxes).matched,2);
  assert.equal(motionScore("transfer",boxes).volumeProfiles,1);
  frames[2][0].reverse();
  assert.equal(viewScore("transfer",frames),false);
});

test("a single world has one readout set and independently measured chart points",()=>{
  const indices=[];
  assert.deepEqual(readPair("cart",["Remaining 6 m","Position 6 m"],indices),[6,6]);
  assert.deepEqual(indices,[1,0]);
  const frames=[0,4,8,12].map(v=>[[v,12-v]]);
  const dots=frames.map(([[x,y]],i)=>[[i*20,80-x],[i*20,80-y]]);
  assert.deepEqual(filmScore("cart",frames,dots),{correct:true,historyMatched:true});
  assert.equal(viewScore("cart",frames),null);
  dots[2][1][1]++;
  assert.deepEqual(filmScore("cart",frames,dots),{correct:true,historyMatched:false});
  assert.equal(filmScore("cart",frames,[]).historyMatched,null);
});

test("evaluation switches can only remove capabilities on fresh eligible scenes",()=>{
  const input={evaluation:"original",sceneTurn:true,handoff:{revision:0}};
  for(const evaluation of variants)assert.equal(evaluationVariant({...input,evaluation},true),evaluation);
  assert.equal(evaluationVariant(input,false),undefined);
  for(const change of [{evaluation:"other"},{sceneTurn:false},...[{revision:2},{scope:{}},{continuation:{}},
    {conversation:[{}]},{nodes:[{}]}].map(h=>({handoff:{revision:0,...h}}))])
    assert.equal(evaluationVariant({...input,...change},true),undefined);
});

test("include failed attempts in the cost per committed scene, never invent usage or human results",()=>{
  const failure={...trial,id:"second",outcome:"timeout",sceneMs:null,correct:null};
  const input={trials:[trial,failure],usdPerMillion:{input:1,output:2}};
  const [empty,r]=summarize(input);
  assert.equal(empty.usdPerScene,null);
  assert.equal(r.comprehension,null);
  assert.equal(r.scenes,1);
  assert.equal(r.tokensPerScene,260);
  assert.equal(r.usdPerScene,320/1e6);
  assert.deepEqual(r.failures,[{id:"second",outcome:"timeout"}]);
  assert.equal(summarize({trials:[trial]})[1].usdPerScene,null);
  failure.output=null;
  assert.equal(summarize(input)[1].tokensPerScene,null);
  assert.equal(summarize(input)[1].usdPerScene,null);
  const a={trial:"first",correct:1,total:2};
  assert.deepEqual(summarize({...input,assessments:[a]})[1].comprehension,{assessments:1,correct:1,total:2});
  for(const row of [{...a,correct:3},{...a,trial:"second"}])
    assert.throws(()=>summarize({...input,assessments:[row]}));
  assert.throws(()=>summarize({trials:[trial,trial]}));
  assert.throws(()=>summarize({trials:[trial,{...failure,model:"other"}]}));
  const rejected={...trial,specialist:"fallback",reason:"parts"};
  assert.deepEqual(summarize({trials:[rejected]})[1].rejected,[{id:"first",reason:"parts"}]);
  assert.throws(()=>summarize({trials:[{...rejected,reason:"private content"}]}));
  assert.throws(()=>summarize({trials:[{...trial,reason:"parts"}]}));
  assert.throws(()=>summarize({trials:[{...rejected,simplified:true}]}));
  const simple={...trial,specialist:"accepted",simplified:true};
  assert.equal(summarize({trials:[simple]})[1].simplified,1);
});

test("separate simulation repairs from visual rejections without guessing historical roles",()=>{
  const sim={...trial,specialist:"fallback",specialistRole:"simulation",reason:"validation"};
  const visual={...trial,id:"second",specialist:"accepted",specialistRole:"visual"};
  const legacy={...trial,id:"third",specialist:"fallback",reason:"parts"};
  const row=summarize({trials:[sim,visual,legacy]})[1];
  assert.equal(row.visualAttempts,1);
  assert.equal(row.visualAccepted,1);
  assert.equal(row.unclassified,1);
  assert.equal(row.rejected[0].role,"simulation");
  assert.throws(()=>summarize({trials:[{...sim,specialistRole:"unknown label"}]}));
  assert.throws(()=>summarize({trials:[{...trial,specialistRole:"visual"}]}));
});

test("score voluntary transfer questions without retaining the typed answers",async()=>{
  const answers=["y","0","4.375","56"];
  const ask=()=>answers.shift();
  assert.deepEqual(await assess(trial,ask),{trial:"first",correct:2,total:2});
  assert.deepEqual(await assess({...trial,task:"cooling"},ask),{trial:"first",correct:1,total:2});
  await assert.rejects(()=>assess(trial,()=>""),/Incomplete/);
  await assert.rejects(()=>assess({...trial,outcome:"text",correct:null},ask),/delivered/);
});

test("check instrument and history separately and require two readable views",()=>{
  const pairs=[[0,12],[4,8],[8,4],[12,0]];
  const samples=pairs.map(pair=>[pair,pair]);
  assert.equal(viewScore("cart",samples),true);
  assert.equal(viewScore("cart",samples.map(([x])=>[x])),null);
  assert.equal(viewScore("cart",samples.map(([x])=>[x,[]])),null);
  samples[1][1]=[4,7];
  assert.equal(viewScore("cart",samples),false);
  assert.deepEqual(readPair("cart",["Remaining distance 12 m","Position 0 m"]),[0,12]);
  assert.deepEqual(readPair("cooling",["Temperature 55 °C","Temperature difference 35 °C"]),[55,35]);
  assert.deepEqual(readPair("cooling",["Room temperature 20 C","Part temperature 55 C","Gap above room 35 C"]),[55,35]);
  assert.deepEqual(readPair("cooling",["Temp 55 C","Gap 35 C"]),[55,35]);
  assert.deepEqual(readPair("cooling",["Temperature 55 °C","Temperature 56 °C","Gap 35 °C"]),[]);
});

test("moving mark IDs must persist and follow the expected trajectory for credit",()=>{
  const f=[116,52,20,4].map((v,i)=>[["fill",10,136-v,20,v],["other",i*10,1,1,1],["fixed",1,1,1,1]]);
  assert.deepEqual(motionScore("cooling",f),{moving:2,shapes:3,matched:1,customMotion:true});
  assert.equal(motionScore("cart",f).matched,1);
  f[1][0][0]="renamed";
  assert.equal(motionScore("cooling",f).matched,0);
  const t={...trial,task:"cart",specialist:"accepted",views:2,recoveredFrom:"bounds",...motionScore("cart",f)};
  const result=summarize({trials:[t]})[1];
  assert.equal(result.alternate,1);
  assert.equal(result.matchedScenes,1);
  assert.throws(()=>summarize({trials:[{...t,matched:5}]}));
  assert.throws(()=>summarize({trials:[{...t,specialist:"fallback"}]}));
});

test("score witnessed values separately from scene delivery",()=>{
  const final={ready:"[]",order:"[A,B,C]"};
  assert.equal(graphScore([{ready:"[A]",order:"[]"},final]),true);
  assert.equal(graphScore([{ready:"[C]",order:"[A]"},final]),false);
  assert.equal(graphScore([{}]),null);
  assert.equal(coolingScore([[90,70],[55,35],[37.5,17.5],[28.75,8.75]]),true);
  assert.equal(coolingScore([[90,70],[35,55],[37.5,17.5],[28.75,8.75]]),false);
  assert.equal(coolingScore([]),null);
});
