import {z} from "zod";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

// Independent of the compiler. Each pair is measured on the paused SVG.
export function singleDelivery(frames){
  if(frames.length<2)return false;
  const seen=new Set();
  return frames.every(({edge,transfer},i)=>{
    if(!transfer || !Array.isArray(edge) || edge.length!==2 || edge.some(x=>!Number.isInteger(x) || x<0))return false;
    const [from,to]=edge;
    if(i===0)seen.add(from);
    else if(from!==frames[i-1].edge[1])return false;
    if(seen.has(to))return false;
    seen.add(to);
    return true;
  });
}

export const questions={
  impact:"How does a piezoelectric sensor turn a knock into an interrupt that wakes a microcontroller?",
  failover:"How do packets travel through a backup router when the link between the client and the server goes down?",
  mesh:"How does an alert travel through a mesh network if a sensor loses its direct link to the gateway?",
  pedal:"How does an electric guitar signal travel through a distortion pedal to a loudspeaker?",
  cdn:"How does a cache miss at a content delivery network edge bring an image from the origin back to a browser?",
  subscribers:"How does a message broker route one published event to two independent subscribers?",
  servo:"How does a microcontroller use feedback from a wheel encoder to correct motor speed?",
  speakerStory:"How does a loudspeaker turn electrical energy into sound? Show the inside in cross-section and a close-up of the vibrating cone.",
  apertureStory:"How does a camera iris work? Show the blades from the front, then a side view in profile, and a close-up as the opening changes.",
  sealStory:"How does a rubber gasket deform under pressure to stop a leak? Show its changing shape in cross-section.",
  camStory:"How does a rotating eccentric circular cam lift a flat-faced follower on a stamping machine? Explain how contact is maintained on the way back.",
  yokeStory:"How does a Scotch yoke turn a rotating crank pin into straight motion for a reciprocating saw? Show what slides in the slot and what moves with the blade.",
  lvdtStory:"How does an LVDT measure displacement? Show a cutaway and a close-up as the probe rod and attached iron core slide horizontally past fixed windings. Explain what changes at the output.",
  focusStory:"How does an optical inspection stage focus a tiny specimen? Show a cutaway and a close-up of a lens cell sliding vertically with its attached objective and collar while the specimen stays still.",
  dialStory:"How does a magnetic compass indicate heading? Show a cutaway and a close-up of the needle and its painted north tip rotating together over a fixed scale.",
  pinStory:"How does a dot matrix printer make a dot? Show a cutaway and a close-up of a single print pin striking the ink ribbon and returning.",
  spindleStory:"How does an optical encoder measure a motor's rotation? Show the interior in cross-section, then a close-up of the slotted disc and its attached timing mark turning together past a fixed sensor.",
  digitize:"How does a microphone signal become digital audio samples stored in memory?",
  weather:"How do signals from independent temperature and humidity sensors combine to produce a dew point estimate on a weather station display?",
  echo:"How does the echo from an ultrasonic parking sensor become a distance reading on a display?",
  stylus:"Explain a mechanical surface gauge. A rounded probe slides from left to right, staying in contact with the straight upper surface of a fixed plate that rises towards the right. Why does the probe rise?",
  plotter:"Explain the mechanism of a crossed-bar XY plotter. The pen head rides at the intersection of a sliding vertical bar and a sliding horizontal bar. Move the vertical bar right, then the horizontal bar down, then return both together. How does the pen follow?",
  detent:"Explain how a spring-loaded detent mechanism holds a sliding rail in position. A rounded pin sits in a notch, lifts clear as the rail slides, and drops into the next notch. What does the spring do?",
  interrupter:"How does a slotted optical interrupter detect the position of a moving carriage? Explain how a tab on the carriage blocks and then clears the beam between a fixed emitter and receiver.",
  slidegate:"How does a sliding gate mechanism let grain out of a hopper, hold the opening steady, then stop the grain? Explain which parts move together.",
  checkvalve:"How does a spring-loaded check valve let water flow in one direction and stop it from flowing back?",
  press:"How does a hydraulic press lower its upper platen onto a sheet of metal, hold it against the fixed lower die, and then retract?",
  gripper:"How does a pneumatic parallel gripper close two opposing jaws around a workpiece and release it again? Explain what moves and what stays fixed.",
  belt:"How does an open belt drive transfer motion from a small motor pulley to a larger pulley mounted above and to the right? Explain why their speeds differ.",
  friction:"How do two touching rubber friction wheels turn a smaller driven wheel when the bigger driver turns clockwise? Why does the output turn the other way?",
  solenoid:"How does a linear solenoid pull a plunger into a coil and let a return spring push it back when power is cut? Explain what the spring connects.",
  damper:"How does a hinged ventilation damper flap pivot on the fixed duct wall to open and close an air passage?",
  wedge:"How does a wedge actuator convert horizontal travel into vertical motion of a guided follower? Explain what happens where the inclined face and follower touch.",
  conveyor:"How does a hinged stop release one package on a conveyor belt and hold back the next one? Follow one package as it passes through the opening.",
  blower:"How does a centrifugal blower rotor move air from its intake through the outlet? Follow one particle as the blower starts up.",
  drawbridge:"How does a single-leaf drawbridge let a sailboat through? Show what stays fixed while the road deck rises, waits for clearance and returns.",
  gate:"How does a hinged parking barrier raise its arm to admit a vehicle, hold it open, then lower it again? Explain what stays fixed and what moves.",
  impeller:"How does a centrifugal impeller move water from the eye toward the outlet when the motor starts? Explain what the blades do and where the water goes.",
  lift:"How does a warehouse lift raise a pallet using an overhead cable? It starts on the floor at 0 m, rises 2 m each second and stops at 6 m. Give the history of height and remaining distance in m at 0, 1, 2 and 3 seconds.",
  relay:"How does an electromagnetic relay close a normally open circuit and then release it when power is removed?",
  encoder:"How does a video encoder process a recording over time? It starts with 96 MB of raw input and an empty output file. Each second it consumes 16 MB of raw input and writes 4 MB of encoded output. Give the history of remaining input and encoded output in MB at 0, 1, 2 and 3 seconds.",
  buffer:"How does a network buffer change over time? It initially holds 20 packets. Each second 2 packets arrive and 5 packets are sent. Give the history of packets remaining and cumulative packets sent at 0, 1, 2 and 3 seconds.",
  battery:"How does a battery in a field recorder change as it powers a load? It starts with 48 Wh and supplies 8 Wh each hour without charging. Give the history of remaining and delivered energy in Wh at 0, 1, 2 and 3 hours.",
  rotary:"How does a rotary indexing table turn a workpiece clockwise from 0 degrees toward a stop at 180 degrees? It advances 60 degrees per second. Give the history of angle and remaining angle in degrees at 0, 1, 2 and 3 seconds.",
  optics:"How does an optical attenuator affect a laser beam? Starting at 80 mW, each second the filter halves the transmitted power. There is no reflection. Give the history of transmitted and absorbed power in mW at 0, 1, 2 and 3 seconds.",
  transfer:"How does conservation of volume work when a pump transfers 2 liters per minute from tank A to tank B? Initially A holds 10 liters and B holds 1 liter. Give the volume history for Tank A and Tank B at 0, 1, 2 and 3 minutes.",
  cart:"Simulate and animate a motorized cart traveling horizontally along a 12 m rail with synchronized history. Start at 0 m and move right at constant velocity 4 m/s. Show Position and Remaining distance in meters at 0, 1, 2 and 3 seconds. Show the cart and its moving position marker.",
  graph:"Graph check: Dry run Kahn's topological sort algorithm for A -> B -> C. Animate the ready queue and output order. Explain why C is last in 6 steps.",
  cooling:"Cooling check: Animate the cooling of a hot metal part over time with a moving thermometer and synchronized history. It starts at 90 C in a room at 20 C. Halve the temperature difference each minute. Show temperature and difference at 0, 1, 2 and 3 minutes."
};
export const variants=["original","director","delegated"];
const count=z.number().int().nonnegative().safe();
const time=count.nullable();
const trial=z.strictObject({
  id:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),task:z.enum(Object.keys(questions)),
  variant:z.enum(variants),model:z.string().min(1).max(128),version:z.string().min(1).max(32),
  outcome:z.enum(["scene","text","error","timeout","interrupted","unconfirmed"]),
  elapsedMs:count,openingMs:time,sceneMs:time,commitMs:time,
  providerContactMs:count.optional(),matchedTransfers:count.max(6).optional(),articulatedParts:count.max(6).optional(),
  detailMotion:z.boolean().optional(),
  sharedLens:z.boolean().optional(),sceneryLayers:count.max(4).optional(),
  illustrationLayers:count.max(18).optional(),
  singleDelivery:z.boolean().optional(),
  input:count.nullable(),output:count.nullable(),calls:count.nullable(),
  specialist:z.enum(["accepted","fallback","none","unknown"]),
  specialistRole:z.enum(["visual","simulation","staging"]).optional(),
  primaryIssue:z.enum(["box","paint","identity","primitive","schema","fields"]).optional(),
  simplified:z.literal(true).optional(),
  fitted:z.literal(true).optional(),
  reason:z.enum(["transport","response","truncated","tool","arguments","parts","motion","signal","geometry","binding","bounds","layout","static","format","validation"]).optional(),
  recoveredFrom:z.enum(["parts","motion","signal","binding","bounds","layout","static","format"]).optional(),
  shapes:count.optional(),moving:count.optional(),matched:count.optional(),views:count.optional(),
  spatialActors:count.max(7).optional(),changingPaths:count.max(28).optional(),jointContacts:count.max(14).optional(),
  courierTravel:z.boolean().optional(),
  turningAssemblies:count.max(3).optional(),bearingAligned:z.boolean().optional(),radialCopies:count.max(21).optional(),
  spatialCamera:z.boolean().optional(),
  storyParts:count.min(3).max(10).optional(),storyViews:count.max(5).optional(),
  storySolids:count.max(10).optional(),storyFormChanges:count.max(10).optional(),
  twoFaceContact:z.boolean().optional(),compressed:z.boolean().optional(),rotaryCycle:z.boolean().optional(),
  storyPlayed:count.max(5).optional(),storyAnimated:count.max(5).optional(),storyCameraSamples:count.optional(),
  storyZoomPct:count.max(400).optional(),storyReveals:count.max(10).optional(),storyRedraws:count.max(10).optional(),
  apertureCycle:z.boolean().optional(),actorInks:count.max(160).optional(),
  suspended:z.boolean().optional(),surfaceContacts:count.max(2).optional(),contactStates:z.array(z.boolean()).min(3).max(6).optional(),
  volumeProfiles:z.number().int().min(0).max(2).optional(),
  selectableProfiles:z.number().int().min(0).max(2).optional(),
  containedProfiles:z.number().int().min(0).max(2).optional(),
  rollingContacts:count.optional(),routedMarkers:count.optional(),
  rotatingMarks:count.optional(),artLayers:count.optional(),angleMatched:z.boolean().optional(),
  connectedPorts:count.max(6).optional(),slopedLinks:count.max(3).optional(),powerMatched:z.boolean().optional(),alignedAxle:z.boolean().optional(),
  litSubject:z.boolean().optional(),dischargeProfile:z.boolean().optional(),
  drawingRejections:count.optional(),
  httpStatuses:z.array(z.union([z.literal(0),count.min(100).max(599)])).max(15).optional(),
  retryCauses:z.array(z.enum(["length","arguments","format","unknown"]).nullable()).min(2).max(15).optional(),
  drawingIssues:z.array(z.enum(["schema","contour","rect","rectschema","rectempty","rectbounds","circle","outline","path","identity","contact","trajectory","motion","composition","size","validation","causality","payload","placement","preflight","illustration","beatfields","actorfields","head","housing","engraving","mount","palette","direction"])).min(1).max(3).optional(),
  modelRejections:count.optional(),namedBodies:count.optional(),
  modelIssues:z.array(z.enum(["description","identity","quantity","caption","check","fields","expression","layout","validation"])).max(3).optional(),
  containedInsets:z.boolean().optional(),sameBeamColor:z.boolean().optional(),
  integrated:z.literal(true).optional(),historyMatched:z.boolean().nullable().optional(),
  comparablePlots:z.boolean().optional(),
  cameraChanged:z.boolean().optional(),
  customMotion:z.boolean().nullable(),correct:z.boolean().nullable(),
  cues:count,playbackVerified:z.literal(true).optional(),voiceStartMs:count.nullable().optional(),
  uprightMovingLabel:z.boolean().optional(),groundedCues:count.optional(),outletHit:z.boolean().optional(),
  trailContained:z.boolean().optional(),trailAttached:z.boolean().optional(),
  minimumTracerPx:count.optional(),
  driveContact:z.boolean().optional(),driveRatio:z.boolean().optional(),paintedEnds:count.optional(),
  beltLabelsClear:z.boolean().optional(),springCycle:z.boolean().optional(),
  roundRoller:z.boolean().optional(),guidedContact:z.boolean().optional(),passageCycle:z.boolean().optional(),
  driveSeated:z.boolean().optional(),travelVerified:z.boolean().optional(),
  travelGuides:count.max(2).optional(),openFlow:z.boolean().optional(),gateCycle:z.boolean().optional(),
  beamCycle:z.boolean().optional(),intersectionCycle:z.boolean().optional(),seatCycle:z.boolean().optional(),
  roundedContact:z.boolean().optional(),probeLabelClear:z.boolean().optional(),shaftContinuous:z.boolean().optional()
});

export function roundedContact(frames,task,requireClearLabel=false,requireShaft=false){
  if(frames.length!==4)return false;
  return frames[0].profiles.some(p=>p.supports.some(stock=>{
    const path=frames.map(f=>f.profiles.find(r=>r.id===p.id));
    if(!path.every(r=>r?.rounded && (!requireClearLabel || r.labelClear) && (!requireShaft || r.continuous)))return false;
    if(task==="detent")return seatCycle(frames.map(f=>f.seats.filter(s=>s.id===p.id && s.rail===stock)));
    return path.every((r,k)=>r.supports.includes(stock) && (!k || r.x>=path[k-1].x-.2 && r.y<=path[k-1].y+.2)) &&
      path[3].x-p.x>12 && p.y-path[3].y>5;
  }));
}

export function seatCycle(frames){
  return frames.length===4 && frames[0].some(({id,rail,seat,engaged})=>engaged &&
    frames.every((rows,k)=>rows.some(p=>p.id===id && p.rail===rail &&
      p.seat===(k<2?seat:1-seat) && (k===0 || k===3?p.engaged:p.clear))));
}

// Inspect stable primary contours in world space. No actor names, camera
// shifts, captions or guide arrows can establish a successful traversal.
export function intersectionCycle(frames){
  if(frames.length!==4)return false;
  const seen=new Set();
  const actors=frames[0].filter(([id])=>{
    const body=/^art-([\w-]+)_(?:p0|f-[A-Za-z0-9]+)$/.exec(id)?.[1];
    if(!body || seen.has(body))return false;
    seen.add(body);
    return true;
  }).map(([id])=>
    frames.map(f=>f.find(m=>m[0]===id))).filter(row=>row.every(m=>m && m[3]>0 && m[4]>0 && !m[5]))
    .map(row=>row.map(([,x,y,w,h])=>({x:x+w/2,y:y+h/2,w,h})));
  const close=(x,y)=>Math.abs(x-y)<.4;
  const vertical=actors.filter(([a,b,c,d])=>a.h>3*a.w && b.x>a.x+5 && close(b.x,c.x) &&
    close(a.x,d.x) && [b,c,d].every(p=>close(p.y,a.y)));
  const horizontal=actors.filter(([a,b,c,d])=>a.w>3*a.h && c.y>b.y+5 && close(a.y,b.y) &&
    close(a.y,d.y) && [b,c,d].every(p=>close(p.x,a.x)));
  return vertical.some(v=>horizontal.some(h=>actors.some(head=>head!==v && head!==h &&
    head.every((p,k)=>close(p.x,v[k].x) && close(p.y,h[k].y) &&
      Math.abs(p.x-h[k].x)<h[k].w/2 && Math.abs(p.y-v[k].y)<v[k].h/2))));
}
const assessment=z.strictObject({trial:z.string(),correct:count,total:count.positive()});
const rate=z.number().nonnegative();
const study=z.strictObject({trials:z.array(trial).min(1),assessments:z.array(assessment).default([]),
  usdPerMillion:z.strictObject({input:rate,output:rate}).optional()});

export function graphScore(rows){
  if(!rows.length || rows.some(r=>typeof r.ready!=="string" || typeof r.order!=="string"))return null;
  const chain=["A","B","C"];
  let previous=0;
  for(const {ready,order} of rows){
    const n=[0,1,2,3].find(i=>order==="["+chain.slice(0,i).join(",")+"]");
    if(n===undefined || n<previous || (ready!=="[]" && (n===3 || ready!=="["+chain[n]+"]")))return false;
    previous=n;
  }
  return previous===3 && rows.at(-1).ready==="[]";
}

const references={
  lift:[[0,6],[2,4],[4,2],[6,0]],
  encoder:[[96,0],[80,4],[64,8],[48,12]],
  buffer:[[20,0],[17,5],[14,10],[11,15]],
  battery:[[48,0],[40,8],[32,16],[24,24]],
  rotary:[[0,180],[60,120],[120,60],[180,0]],
  optics:[[80,0],[40,40],[20,60],[10,70]],
  transfer:[[10,1],[8,3],[6,5],[4,7]],
  cooling:[[90,70],[55,35],[37.5,17.5],[28.75,8.75]],
  cart:[[0,12],[4,8],[8,4],[12,0]]
};
export function coolingScore(samples){return numericScore("cooling",samples);}
function numericScore(task,samples){
  if(!samples.length || samples.some(row=>row.length!==2))return null;
  const expected=references[task];
  return samples.length===expected.length && samples.every((row,i)=>row.every((v,j)=>v===expected[i][j]));
}

// Check each view independently. A correct history must never conceal a
// wrong value on the instrument. Unreadable views are unscored.
export function viewScore(task,samples){
  if(!samples.length || samples.some(frame=>frame.length!==2))return null;
  const scores=[0,1].map(index=>numericScore(task,samples.map(frame=>frame[index])));
  return scores.includes(false)?false:scores.includes(null)?null:true;
}

// A composite has one set of values and separate plotted histories. Never
// count a copy of the same text as independent evidence from a second view.
export function filmScore(task,samples,plots){
  const reference=references[task];
  const correct=numericScore(task,samples.map(f=>f.length===1?f[0]:[]));
  if(plots.length!==reference.length || plots.some(f=>f.length!==2 ||
    f.some(p=>p===null || p.length!==2 || !p.every(Number.isFinite))))return {correct,historyMatched:null};
  const historyMatched=[0,1].every(col=>{
    const [x,y]=plots[0][col],end=plots.at(-1)[col];
    const delta=reference.at(-1)[col]-reference[0][col];
    return end[0]>x && delta*(end[1]-y)<0 && plots.every((f,i)=>
      Math.abs(f[col][0]-x-i*(end[0]-x)/(plots.length-1))<.05 &&
      Math.abs(f[col][1]-y-(reference[i][col]-reference[0][col])*(end[1]-y)/delta)<.05);
  });
  // The plots can have different vertical anchors. Compare displacement
  // per unit rather than the absolute ordinate of either endpoint.
  if(["encoder","buffer","battery"].includes(task)){
    const dy=j=>plots.at(-1)[j][1]-plots[0][j][1];
    const delta=j=>reference.at(-1)[j]-reference[0][j];
    return {correct,historyMatched,comparablePlots:historyMatched && Math.abs(dy(1)-dy(0)*delta(1)/delta(0))<.05};
  }
  return {correct,historyMatched};
}

export function readPair(task,labels,indices=[]){
  const patterns=task==="transfer"?[/\btank\s*A\b|^A\b/i,/\btank\s*B\b|^B\b/i]:
    task==="lift"?[/height|elevation|lifted|altitude|position|risen/i,/remaining|left|to go|distance to/i]:
    task==="encoder"?[/input|raw|remaining/i,/output|encoded|compressed|written/i]:
    task==="buffer"?[/remaining|buffer|queued|backlog|occupancy|packets? left/i,/sent|transmitted|forwarded|departed/i]:
    task==="battery"?[/remaining|stored|left/i,/delivered|used|consumed|supplied/i]:
    task==="rotary"?[/angle|position|turned|rotation|^θ/i,/remaining|left|to go|to stop/i]:
    task==="optics"?[/transmi|output|through/i,/absorb|loss|lost/i]:
    task==="cart"?[/position|^x\b|trave[l]+ed/i,/remaining|left|to go/i]:
    [/\btemp(?:erature)?\b|^T\b|^part\b/i,/gap|excess|difference|above|delta|^dT\b/i];
  const suffix=task==="transfer"?/(-?\d+(?:\.\d+)?)\s*(?:l|liters?|litres?)?\s*$/i:
    task==="encoder"?/(-?\d+(?:\.\d+)?)\s*MB\s*$/:
    task==="buffer"?/(-?\d+(?:\.\d+)?)\s*(?:packets?|pkts?)?\s*$/i:
    task==="battery"?/(-?\d+(?:\.\d+)?)\s*Wh\s*$/:
    task==="rotary"?/(-?\d+(?:\.\d+)?)\s*(?:°|deg|degrees?)?\s*$/i:
    task==="optics"?/(-?\d+(?:\.\d+)?)\s*(?:mW|milliwatts?)\s*$/:
    task==="cart" || task==="lift"?/(-?\d+(?:\.\d+)?)\s*(?:m|met[e]rs?|metres?)?\s*$/i:
    /(-?\d+(?:\.\d+)?)\s*(?:°?\s*C|degrees Celsius)?\s*$/i;
  const values=[];
  for(const [index,label] of labels.entries()){
    if(!label)continue;
    if(task==="battery" && /^charge remaining\b/i.test(label) && !/Wh\s*$/.test(label))continue;
    const i=patterns[1].test(label)?1:patterns[0].test(label)?0:-1;
    if(i<0)continue;
    if(task==="encoder" && i===0 && /\b(?:consumed|processed|read so far)\b/i.test(label))continue;
    if(task==="cooling" && i===0 && /\b(room|ambient|environment)\b/i.test(label))continue;
    const match=label.match(suffix);
    if(!match || values[i]!==undefined)return [];
    values[i]=Number(match[1]);
    indices[i]=index;
  }
  return values[0]!==undefined && values[1]!==undefined?values:[];
}

// Count stable SVG marks whose motion follows the expected normalized
// sequence. A geometric correlation alone cannot establish semantic meaning.
export function motionScore(task,frames,exposed){
  if(frames.length<2)return {customMotion:null};
  const ref=references[task].map(row=>row[0]);
  const profiles=new Set();
  const selectable=new Set();
  const contained=new Set();
  let moving=0,matched=0,rotatingMarks=0,angleMatched=false,dischargeProfile=false;
  for(const [id,...start] of frames[0]){
    const boxes=frames.map(f=>f.find(mark=>mark[0]===id)?.slice(1));
    if(boxes.some(b=>!b))continue;
    if(!boxes.some(box=>box.some((n,k)=>Math.abs(n-start[k])>.01)))continue;
    moving++;
    if(task==="battery" && boxes.length===ref.length && start[3]>1 &&
      boxes.every(([,y,w,h],i)=>Math.abs(y+h-start[1]-start[3])<.05 &&
        Math.abs(w-start[2])<.05 && Math.abs(h-start[3]*ref[i]/ref[0])<.05))
      dischargeProfile=true;
    if(start.length===5 && boxes.some(b=>Math.abs(b[4]-start[4])>.1)){
      rotatingMarks++;
      if(task==="rotary" && boxes.length===ref.length &&
        boxes.every((b,i)=>Math.abs(b[4]-ref[i])<.1))angleMatched=true;
    }
    // Normalized deltas miss a false empty tank. Check each tank's
    // absolute height ratios and fixed baseline across all four cues.
    if(task==="transfer" && boxes.length===ref.length && start[3]>=1){
      for(const column of [0,1]){
        const scale=start[3]/references.transfer[0][column];
        if(boxes.every(([,y,,height],i)=>
          Math.abs(y+height-start[1]-start[3])<.05 &&
          Math.abs(height-scale*references.transfer[i][column])<.1)){
          profiles.add(column);
          if(frames.every((frame,i)=>{
            const well=frame.find(m=>m[0]===id+"-well");
            const [x,y,w,h]=boxes[i];
            return well && well[1]<=x && well[2]<=y &&
              x+w<=well[1]+well[3]+.01 && y+h<=well[2]+well[4]+.01;
          }))contained.add(column);
          if(exposed?.length===frames.length && exposed.every(ids=>ids.includes(id)))selectable.add(column);
        }
      }
    }
    if(boxes.length===ref.length && start.slice(0,4).some((v,k)=>{
      const distance=boxes.at(-1)[k]-v;
      return Math.abs(distance)>=1 && boxes.every((box,i)=>
        Math.abs(box[k]-v-distance*(ref[i]-ref[0])/(ref.at(-1)-ref[0]))<.05);
    }))matched++;
  }
  const layers=frames[0].map(([id])=>id.match(/^art-(.+)_\d+(?:-|$)/)?.[1])
    .filter(id=>id && !/^(gauge\d+|conduit)$/.test(id));
  return {shapes:frames[0].length,moving,matched,customMotion:moving>0,
    ...(task==="battery" && {dischargeProfile}),
    ...(frames[0].some(row=>row.length===6) && {artLayers:new Set(layers).size,rotatingMarks,
      ...(task==="rotary" && {angleMatched})}),
    ...(task==="transfer" && moving>0 && {volumeProfiles:profiles.size,containedProfiles:contained.size,
      ...(exposed && {selectableProfiles:selectable.size})})};
}

function median(values){
  if(!values.length)return null;
  const sorted=values.slice().sort((a,b)=>a-b);
  return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
}

export function summarize(input){
  const {trials,assessments,usdPerMillion:prices}=study.parse(input);
  const ids=new Map();
  for(const t of trials){
    if(ids.has(t.id))throw Error("Duplicate trial ID");
    if(t.httpStatuses && t.httpStatuses.length!==t.calls)throw Error("Missing request status");
    if(t.retryCauses && (t.retryCauses.length!==t.calls || t.retryCauses[0]!==null ||
      !t.retryCauses.some(Boolean)))throw Error("Invalid retry attribution");
    if(t.version!==trials[0].version || t.model!==trials[0].model)throw Error("Separate models and versions");
    if(t.specialistRole && !["accepted","fallback"].includes(t.specialist) ||
      t.integrated && (t.views!==1 || t.outcome!=="scene" || t.task==="graph") ||
      !t.integrated && (t.historyMatched!==undefined || t.cameraChanged!==undefined) ||
      (t.simplified || t.fitted || t.recoveredFrom) && (t.specialist!=="accepted" || t.specialistRole && t.specialistRole!=="visual") ||
      t.recoveredFrom && t.simplified || t.reason && t.specialist!=="fallback" ||
      t.matched>t.moving || t.moving>t.shapes || t.rotatingMarks>t.moving || t.artLayers>t.shapes ||
      t.angleMatched!==undefined && (t.task!=="rotary" || t.angleMatched && !t.rotatingMarks) ||
      t.alignedAxle!==undefined && t.task!=="rotary" ||
      t.litSubject!==undefined && t.task!=="cooling" || t.dischargeProfile!==undefined && t.task!=="battery" ||
      (t.powerMatched!==undefined || t.sameBeamColor!==undefined) && t.task!=="optics" ||
      t.modelIssues && t.modelIssues.length>(t.modelRejections??0) ||
      t.drawingIssues && t.drawingIssues.length>(t.drawingRejections??0) ||
      (t.driveContact===undefined)!==(t.driveRatio===undefined) ||
      t.driveContact!==undefined && (!["belt","friction"].includes(t.task) || t.turningAssemblies!==2) ||
      t.paintedEnds!==undefined && (!["solenoid","checkvalve"].includes(t.task) || t.paintedEnds>(t.jointContacts??0)) ||
      t.openFlow!==undefined && (t.task!=="checkvalve" || t.openFlow && t.cues!==4) ||
      t.gateCycle!==undefined && (t.task!=="slidegate" || t.gateCycle && t.cues!==4) ||
      t.beamCycle!==undefined && (t.task!=="interrupter" || t.beamCycle && t.cues!==4) ||
      t.apertureCycle!==undefined && (t.beamCycle===undefined || t.apertureCycle && t.cues!==4) ||
      Object.keys(t).some(k=>k.startsWith("story")) && (!t.storyParts || !t.playbackVerified ||
        !t.storyViews || t.storyViews>t.cues || t.storyPlayed===undefined || t.storyAnimated===undefined ||
        t.storySolids>t.storyParts || t.storyFormChanges>(t.storyRedraws??0) ||
        t.storyPlayed>t.cues || t.storyAnimated>t.storyPlayed || t.storyReveals>t.storyParts ||
        t.storyRedraws>t.storyParts || t.customMotion!==(t.storyAnimated>0)) ||
      (t.twoFaceContact!==undefined || t.compressed!==undefined) && (t.task!=="sealStory" || !t.storyParts ||
        t.compressed===undefined || t.twoFaceContact===undefined || t.compressed && !t.twoFaceContact) ||
      t.actorInks!==undefined && !t.spatialActors ||
      t.rotaryCycle!==undefined && (!["camStory","yokeStory"].includes(t.task) || !t.storyParts ||
        t.rotaryCycle && (t.cues!==5 || t.storyPlayed!==5 || t.storyAnimated<4)) ||
      t.intersectionCycle!==undefined && (t.task!=="plotter" || t.intersectionCycle && t.cues!==4) ||
      t.seatCycle!==undefined && (t.task!=="detent" || t.seatCycle && t.cues!==4) ||
      t.probeLabelClear!==undefined && (t.task!=="stylus" || t.probeLabelClear && !t.roundedContact) ||
      t.shaftContinuous!==undefined && (t.roundedContact===undefined || t.shaftContinuous && !t.roundedContact) ||
      t.roundedContact!==undefined && (!["stylus","detent"].includes(t.task) || t.roundedContact && (t.cues!==4 || t.task==="detent" && !t.seatCycle)) ||
      t.travelGuides!==undefined && (!t.spatialActors || t.travelGuides>t.spatialActors) ||
      t.springCycle!==undefined && (!["solenoid","checkvalve"].includes(t.task) || t.paintedEnds===undefined ||
        t.springCycle && (t.paintedEnds!==2 || t.cues<3)) ||
      t.beltLabelsClear!==undefined && (t.task!=="belt" || t.driveContact===undefined) ||
      (t.guidedContact===undefined)!==(t.roundRoller===undefined) ||
      (t.driveSeated===undefined)!==(t.travelVerified===undefined) ||
      t.driveSeated!==undefined && (!["press","gripper","solenoid"].includes(t.task) ||
        t.driveSeated && t.cues!==4 || t.travelVerified && !t.driveSeated) ||
      t.guidedContact!==undefined && (t.task!=="wedge" || t.guidedContact && !t.roundRoller) ||
      t.passageCycle!==undefined && (t.task!=="damper" || t.passageCycle && t.cues!==4) ||
      (t.suspended!==undefined || t.surfaceContacts!==undefined) && t.task!=="lift" ||
      t.contactStates && (t.task!=="relay" || t.contactStates.length!==t.cues) ||
      t.comparablePlots!==undefined && (!t.integrated || !["encoder","buffer","battery"].includes(t.task)) ||
      t.slopedLinks!==undefined && t.slopedLinks>Math.max(0,(t.namedBodies??0)-1) ||
      t.connectedPorts!==undefined && t.connectedPorts>(t.task==="optics"?4:2*Math.max(0,(t.namedBodies??0)-1)) ||
      t.volumeProfiles!==undefined && (t.task!=="transfer" || !t.customMotion || t.volumeProfiles>t.moving) ||
        t.selectableProfiles!==undefined && (t.volumeProfiles===undefined || t.selectableProfiles>t.volumeProfiles) ||
        t.containedProfiles!==undefined && (t.volumeProfiles===undefined || t.containedProfiles>t.volumeProfiles) ||
        t.rollingContacts!==undefined && (t.task!=="cart" || t.rollingContacts>t.moving) ||
        t.routedMarkers!==undefined && (t.task!=="transfer" || t.routedMarkers>t.moving) ||
      (t.sharedLens!==undefined || t.sceneryLayers!==undefined) && t.courierTravel===undefined ||
      t.courierTravel!==undefined && (!!t.spatialCamera!==!!t.sharedLens || !t.playbackVerified || !t.spatialActors || !["cdn","subscribers","servo","digitize","weather","echo","mesh","pedal","failover","impact"].includes(t.task) || t.courierTravel && !t.customMotion) ||
      t.moving!==undefined && t.customMotion!==(t.moving>0 || (t.changingPaths??0)>0 || (t.turningAssemblies??0)>0 || !!t.courierTravel) ||
      t.outcome==="scene" && t.sceneMs===null ||
      t.playbackVerified && (t.outcome!=="scene" || t.cues<2) ||
      t.uprightMovingLabel && (!t.turningAssemblies || !["gate","drawbridge","conveyor","damper"].includes(t.task)) ||
      t.groundedCues!==undefined && (t.groundedCues>t.cues || !["gate","drawbridge","conveyor"].includes(t.task)) ||
      t.outletHit!==undefined && (!["impeller","blower"].includes(t.task) || !t.cues) ||
      (t.trailContained===undefined)!==(t.trailAttached===undefined) ||
      (t.minimumTracerPx!==undefined || t.trailContained!==undefined) && t.outletHit===undefined ||
      t.voiceStartMs!=null && (t.outcome!=="scene" || t.cues<2) ||
      t.outcome!=="scene" && (t.correct!==null || t.customMotion!==null) ||
      t.providerContactMs>t.elapsedMs ||
      t.matchedTransfers!==undefined && (!t.spatialActors || t.matchedTransfers>t.cues ||
        t.articulatedParts===undefined || t.articulatedParts>t.spatialActors) ||
      t.articulatedParts!==undefined && t.matchedTransfers===undefined ||
      t.illustrationLayers!==undefined && (t.matchedTransfers===undefined || t.illustrationLayers>3*t.spatialActors) ||
      t.singleDelivery!==undefined && (t.matchedTransfers===undefined ||
        !["mesh","failover","pedal","impact","digitize"].includes(t.task) ||
        t.singleDelivery && (t.matchedTransfers!==t.cues || t.spatialActors!==t.cues+1)) ||
      t.detailMotion!==undefined && (t.courierTravel===undefined || t.detailMotion && !t.articulatedParts) ||
      t.sceneMs>t.elapsedMs || t.openingMs>t.elapsedMs)throw Error("Inconsistent trial");
    ids.set(t.id,t);
  }
  for(const a of assessments)if(a.correct>a.total || ids.get(a.trial)?.outcome!=="scene")throw Error("Invalid assessment");
  return [...new Set(trials.map(t=>t.task))].flatMap(task=>variants.map(variant=>{
    const group=trials.filter(t=>t.task===task && t.variant===variant);
    const successes=group.filter(t=>t.outcome==="scene");
    const measured=successes.filter(t=>t.correct!==null);
    const responses=assessments.filter(a=>group.includes(ids.get(a.trial)));
    const sum=key=>group.length && group.every(t=>t[key]!==null)?group.reduce((n,t)=>n+t[key],0):null;
    const input=sum("input"),output=sum("output");
    const known=input!==null && output!==null && successes.length>0;
    return {task,variant,trials:group.length,scenes:successes.length,
      callsKnown:group.filter(t=>t.calls!==null).length,
      singleCallScenes:successes.filter(t=>t.calls===1).length,
      failures:group.filter(t=>t.outcome!=="scene").map(t=>({id:t.id,outcome:t.outcome})),
      checked:measured.length,correct:measured.filter(t=>t.correct).length,
      accepted:group.filter(t=>t.specialist==="accepted").length,fallback:group.filter(t=>t.specialist==="fallback").length,
      visualAttempts:group.filter(t=>t.specialistRole==="visual").length,
      visualAccepted:group.filter(t=>t.specialistRole==="visual" && t.specialist==="accepted").length,
      unclassified:group.filter(t=>!t.specialistRole && ["accepted","fallback"].includes(t.specialist)).length,
      simplified:group.filter(t=>t.simplified).length,
      fitted:group.filter(t=>t.fitted).length,
      alternate:group.filter(t=>t.recoveredFrom).length,
      matchedScenes:successes.filter(t=>t.correct===true && t.matched>0).length,
      rejected:group.filter(t=>t.specialist==="fallback").map(t=>({id:t.id,reason:t.reason??"unknown",
        ...(t.specialistRole?{role:t.specialistRole}:{})})),
      motionChecked:successes.filter(t=>t.customMotion!==null).length,
      playbackVerified:successes.filter(t=>t.playbackVerified).length,
      rotatingScenes:successes.filter(t=>t.turningAssemblies>0).length,
      alignedRotations:successes.filter(t=>t.turningAssemblies>0 && t.bearingAligned).length,
      customMotion:successes.filter(t=>t.customMotion===true).length,
      medianElapsedMs:median(group.map(t=>t.elapsedMs)),
      medianCommitMs:median(successes.flatMap(t=>t.commitMs===null?[]:[t.commitMs])),
      medianOpeningMs:median(group.flatMap(t=>t.openingMs===null?[]:[t.openingMs])),
      medianSceneMs:median(successes.map(t=>t.sceneMs)),
      input,output,tokensPerScene:known?(input+output)/successes.length:null,
      usdPerScene:known && prices?(input*prices.input+output*prices.output)/1e6/successes.length:null,
      comprehension:responses.length?{assessments:responses.length,
        correct:responses.reduce((s,a)=>s+a.correct,0),total:responses.reduce((s,a)=>s+a.total,0)}:null};
  }));
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(JSON.stringify(summarize(JSON.parse(readFileSync(process.argv[2],"utf8").replace(/^\uFEFF/,""))),null,2));
}
