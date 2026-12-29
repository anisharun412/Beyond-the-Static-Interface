export function slideFixture(task,axis="horizontal",finish="section"){
  const spring=task==="solenoid",press=task==="press";
  return {title:"Drive",steps:["Rest","Actuate","Hold","Release"],drive:{
    ...(!press && {axis}),finish,travel:40,rodWidth:16,rod:"#536594",paper:"#fff8eb",
    housing:{label:"Body",color:"#316483",details:[{circle:[50,50,15],color:"#fa4"}]},
    slider:{label:"Slider",color:"#78315f",details:[{rect:[10,20,30,14],color:"#eee"}]},
    ...(!spring && {load:{label:"Stock",color:"#806363",details:[{rect:[0,0,100,10],color:"#fa5"}]}})
  }};
}

export const opposedFilm={title:"Parallel drive",steps:["Open","The jaws are apart.","Hold","The jaws are gripping."],
  rig:{actors:[
    {id:"stripe",follow:"west",box:[126,91,7,54],parts:[{rect:[0,0,100,100],color:"#aaa"}]},
    {id:"west",box:[114,80,40,80],dock:{target:"piece",side:"left",gaps:[50,0,0,50]},
      parts:[{kind:"rect",x:0,y:0,w:90,h:100,fill:"#aac"}]},
    {id:"east",box:[330,80,40,80],dock:{target:"piece",side:"right",gaps:[50,0,0,50]},
      parts:[{shape:"path",d:"M10 0 H100 V100 H10 Z",fill:"#de7"}]},
    {id:"piece",box:[190,80,100,80],parts:[{rect:[10,10,80,80],color:"#5ce"}]}
  ],shots:["wide","piece","east","wide"]}};

export const passageFixture={title:"Air control",steps:["Block","Open","Pass","Close"],
  passage:{direction:"right",wall:"#446682",blade:"#CE8765",flow:"#87def5",thickness:16,
    openAngle:15,bladeLabel:"Flap"},
  bladeDetails:[{circle:[30,50,38],color:"#ffe"},{rect:[52,60,50,14],color:"#bbb"}],
  wallDetails:[{path:"M0 30 H100",color:"#789",stroke:2}]};

export const inclineFixture={title:"Sliding contact",steps:["Rest","Slide","Lift","Return"],
  incline:{direction:"right",run:190,rise:72,radius:15,progress:[0,.35,1,0],
    slide:"#385785",shaft:"#a4c2de",frame:"#678",accent:"#ffd672",
    slideLabel:"Carriage",followerLabel:"Follower"},
  trim:[{path:"M0 20 L16 80 H76 L98 15",stroke:2,color:"#fa9"}],
  cap:[{circle:[18,50,40],color:"#ffa"}]};

export const circuit={
  title:"Capacitor charging",assumption:"Ideal 5 V step, 1 kΩ and 1 mF. Each cue advances one second.",
  initial:{v:0,source:5},next:{v:"source-(source-v)*exp(-0.25)"},
  derive:{current:"source-v"},substeps:4,
  checks:["v>=0 && v<=source","abs(v+current-source)<1e-8"],
  signals:[{key:"v",label:"Charge voltage",unit:"V",min:0,max:5},{key:"current",label:"Current",unit:"mA",min:0,max:5}],
  steps:["Initially {v} V across the plates.","Voltage rises to {v} V.","Only {current} mA now flows.","The capacitor approaches the supply at {v} V."],
  background:"#0A1B29",paired:true,
  layout:`
    path('wire','M70 95 V45 H350 V104 M350 136 V186 H70 V145','#76b2d1',3);
    circle('supply',70,120,26,'#d89547');
    rect('plateA',300,98,100,8,'#5cdbce');rect('plateB',300,132,100,8,'#5cdbce');
    circle('electron',84,45,7,'#fff');drive('electron','v',255,0);
    bar('v',110,154,160,8,'#5cdbce');
    bind('v',175,213);bind('current',205,83);
  `
};

export const driveFixture={title:"Torque transfer",steps:["Input","Pick up","Transfer","Output"],tilt:-22,
  angles:[0,40,115,155],driver:{label:"Input",radius:38,rim:"#274868",parts:[{rect:[42,12,16,76],color:"#fe8"}]},
  driven:{label:"Output",radius:64,rim:"#863648",parts:[{circle:[50,32,12],color:"#ffd"}]}};
export const diagonalBelt={...driveFixture,tilt:-22,gap:220,
  driver:{...driveFixture.driver,label:"Motor pulley 25",radius:25},
  driven:{...driveFixture.driven,label:"Large pulley 75",radius:75}};

export const chamberFilm={title:"Fluid path",steps:["At the eye","Blades accelerate the fluid","Near the rim","The particle passes through the outlet."],
  actors:[
    {id:"casing",box:[100,20,200,200],parts:[{circle:[50,50,50],color:"#375"}]},
    {id:"wheel",box:[120,40,160,160],turn:{pivot:[50,50],angles:[0,45,135,225],repeat:5},
      parts:[{path:"M48 50 Q35 15 62 8 L55 50 Z",color:"#ee9"}]},
    {id:"outlet",box:[276,100,112,40],parts:[{rect:[0,0,100,100],color:"#478"}]},
    {id:"tracer",box:[0,0,12,12],centers:[[200,120],[215,72],[220,26],[330,120]],
      parts:[{type:"circle",cx:50,cy:50,r:45,fill:"#6cf"}]}
  ]};
export const cache={
  title:"Direct mapped cache",assumption:"Two initially empty lines. Addresses are block numbers.",
  initial:{refs:[0,1,2,1],lines:[-1,-1],hits:0},
  next:{hits:"hits + (lines[refs[tick]%2] == refs[tick])",lines:"set(lines,refs[tick]%2,refs[tick])"},
  derive:{misses:"tick-hits",first:"lines[0]",second:"lines[1]"},
  checks:["hits+misses==tick","hits>=0 && misses>=0"],
  signals:[{key:"hits",label:"Hits",min:0,max:4},{key:"misses",label:"Misses",min:0,max:4}],
  steps:["Cold cache.","Read block zero.","Read block one.","Block two replaces zero.","Block one is resident. {hits} hit, {misses} misses."],
  layout:`
    for(let j=0;j<2;j++)rect('bank'+j,52+j*200,80,175,66,state.lines[j]<0?'#304360':'#137877',10);
    bind('hits',136,112);bind('misses',340,112);
    bar('hits',52,171,175,12);bar('misses',252,171,175,12,'#f95');
    circle('request',60+90*i,38,10,'#fff')
  `
};

export const crossSlide={title:"Two independent guides",steps:[
  "At rest.","The head moves right.","The head moves down.","The head stays fixed."
],rig:{actors:[
  {id:"tip",box:[0,0,8,8],pinTo:{target:"head",self:[50,50],at:[50,50]},parts:[{circle:[50,50,50],color:"#ee3"}]},
  {id:"head",label:"Head",box:[18,28,22,24],parts:[{rect:[0,0,100,100],color:"#379"}]},
  {id:"row",label:"Rail",box:[50,68,260,8],to:[50,148,260,8],poses:[0,0,1,1],parts:[{rect:[0,0,100,100],color:"#fcc"}]},
  {id:"col",label:"Post",box:[84,38,6,152],to:[242,38,6,152],poses:[0,1,1,1],parts:[{rect:[0,0,100,100],color:"#cfc"}]},
  {id:"zone",box:[20,20,340,190],parts:[{rect:[0,0,100,100],color:"#def",stroke:1}]}
],constraints:[
  {kind:"align",actor:"head",target:"col",axis:"x"},
  {kind:"align",actor:"head",target:"row",axis:"y"},
  {kind:"inside",actor:"head",target:"zone",margin:10}
]}};

export const beamFixture={title:"Interrupting a sensor",steps:["Clear","Enters","Blocked","Restored"],
  rig:{sight:{from:"led",to:"sensor",carrier:"base",blocker:"flag"},actors:[
    {id:"sensor",label:"Receiver",box:[350,60,44,68],parts:[{rect:[0,0,100,100],color:"#377"}]},
    {id:"base",label:"Slider",box:[160,165,96,26],parts:[{rect:[0,0,100,100],color:"#479"}]},
    {id:"flag",label:"Tab",box:[204,135,26,68],parts:[{rect:[0,0,100,100],color:"#FDA"}]},
    {id:"led",label:"Source",box:[30,40,48,68],parts:[{rect:[0,0,100,100],color:"#F78"}]}
  ]}};

export const shutter={title:"Metering gate",steps:["Closed","Slides left","Open","Shut"],rig:{
  openSide:"right",actors:[
    {id:"bin",box:[80,32,160,92],label:"Inlet",parts:[{path:"M0 0 H100 L65 100 H35 Z",color:"#a75"}]},
    {id:"gate",box:[85,100,84,14],label:"Gate",parts:[{rect:[0,0,100,100],color:"#00f"}]},
    {id:"handle",box:[10,12,20,24],pinTo:{target:"gate",self:[0,50],at:[100,50]},
      parts:[{rect:[0,0,100,100],color:"#a3f"}]}
  ]}};

export const seatedValve={title:"One way flow",steps:["Seated","Moving","Flow","Return"],rig:{
  actors:[
    {id:"seat",box:[40,60,32,100],label:"Seat",parts:[{rect:[0,0,100,100],color:"#718da8"}]},
    {id:"plug",box:[72,80,36,60],label:"Valve",dock:{target:"seat",side:"right",gaps:[0,38,38,0]},
      parts:[{rect:[5,5,90,90],color:"#f27938"}]},
    {id:"cap",box:[218,90,20,40],label:"Support",parts:[{rect:[10,10,80,80],color:"#88baea"}]}
  ],joints:[{from:"plug",to:"cap",a:[50,50],b:[50,50],spring:true,color:"#fff"}]
}};

export const cooling={
  title:"Cooling part",assumption:"Each minute the temperature difference halves in a 20 °C room.",
  initial:{T:90,room:20},next:{T:"room+(T-room)/2"},derive:{gap:"T-room"},
  checks:["T>=room","gap<=70"],signals:[{key:"T",label:"Part",unit:"°C"},{key:"gap",label:"Difference",unit:"°C"}],
  steps:["Hot part","After one minute {T} °C","Two minutes {T} °C","Three minutes {T} °C"],
  paired:true,
  art:[
    ["rect","probe",70,18,30,148,"#25425f",14],
    ["rect","column",80,"155-gap*1.8",10,"gap*1.8","#fd9953",4],
    ["circle","bulb",85,150,15,"#ff9944"],
    ["path","body","M200 100 L260 34 L345 34 L405 100 L345 150 L260 150 Z","#384b65",0],
    ["circle","core",300,95,"12+gap/2","#fe834d"],
    ["line","indicator",107,"155-gap*1.8",158,"155-gap*1.8","#fff",2]
  ]
};

export const recessFixture={title:"Two stops",steps:["Held by spring pressure.","Lift the tip clear.",
  "Advance to the next seat.","Pressure holds the new position."],rig:{
  indexing:{actor:"tip",target:"bar",side:"top"},
  actors:[
    {id:"bar",label:"Slide",box:[80,162,320,44],parts:[{rect:[0,0,100,100],color:"#57728a"},{rect:[10,40,80,12],color:"#9ad"}]},
    {id:"tip",label:"Tip",box:[228,90,24,50],parts:[{path:"M0 0 H100 V76 Q100 100 50 100 Q0 100 0 76 Z",color:"#fd6"}]},
    {id:"base",box:[202,24,76,16],parts:[{rect:[0,0,100,100],color:"#abc"}]}
  ],joints:[{from:"base",to:"tip",a:[50,100],b:[50,0],spring:true,color:"#f76"}]
}};
export const compressedJoint={
  title:"Flange joint",paper:"#141925",
  upper:{label:"Upper flange",color:"#8fabb9",path:"M8 10H92V32H8Z",
    details:[{path:"M10 14H90",color:"#d5eaff"}]},
  lower:{label:"Lower flange",color:"#657789",path:"M8 72H92V92H8Z"},
  pad:{label:"Rubber gasket",color:"#dc7d48",path:"M28 35H72Q82 42 72 49H28Q18 42 28 35Z"},
  introduction:"The joint holds a rubber gasket.",takeaway:"This guarantees no leaks."
};
export const rotaryStudy={
  title:"Inside the drive",paper:"#102134",frame:"#608ba5",drive:"#eeac56",slider:"#36d7ad",accent:"#faf4e8",
  intro:"The crank pin sits in a slot.",application:"The blade moves with the rod.",
  view:"contact",finish:"linework",
  housing:"M0 90L12 12Q25 0 55 5L80 24L96 75L100 100H0Z",
  engraving:"M5 0L100 33L70 100L0 56Z",
  head:"M0 0L100 0L85 15L100 30L85 45L100 60L85 75L100 90L0 100Z"
};
export const cutawayStory={
  title:"Inside a speaker",paper:"#152337",
  parts:[
    {id:"case",role:"shell",label:"Enclosure",color:"#4b6c93",path:"M10 20H90V80H10Z",profile:"M30 20H70V80H30Z"},
    {id:"coil",role:"inside",label:"Voice coil",color:"#fca350",stroke:1,path:"M42 45H50V55H42Z",profile:"M44 40H56V60H44Z"},
    {id:"cone",role:"body",label:"Cone",color:"#7ebdea",path:"M50 45L90 12V88L50 55Z"}
  ],
  shots:[
    {view:"wide",focus:"case",caption:"Sound starts inside the enclosure."},
    {view:"section",focus:"coil",motion:"vibrate",caption:"Alternating current drives the coil."},
    {view:"close",focus:"coil",reshape:"M44 44H52V56H44Z",caption:"The coil pulls on the attached cone."},
    {view:"profile",focus:"case",caption:"The coil sits within the housing."},
    {view:"exploded",focus:"cone",caption:"Here are the parts separated."}
  ]
};
export function approachStudy(){
  return {
    title:"Focus adjustment",paper:"#fff",
    parts:[
      {id:"frame",role:"shell",label:"Housing",color:"#369",path:"M20 10H80V60H20Z"},
      {id:"cell",role:"inside",label:"Lens cell",color:"#a64",path:"M36 36H64V56H36Z"},
      {id:"lens",role:"inside",label:"Objective lens",mountedOn:"cell",color:"#185",path:"M40 56H60V66Q50 70 40 66Z"},
      {id:"sample",role:"body",label:"Specimen",color:"#819",path:"M32 67H68V78H32Z"}
    ],
    shots:[
      {view:"wide",focus:"frame",caption:"The specimen lies beneath the objective."},
      {view:"section",focus:"cell",caption:"The lens fits inside the cell."},
      {view:"close",focus:"cell",motion:"slide",axis:"y",caption:"The lens cell slides toward the specimen."},
      {view:"close",focus:"lens",motion:"slide",axis:"y",caption:"The objective hovers above the stationary specimen."}
    ]
  };
}

export function impactStudy(){
  const p=structuredClone(pinStudy);
  p.parts[0].leaves=6;
  p.parts[1].stroke=2;
  p.parts.push({id:"dot",label:"Printed dot",role:"body",path:"M74 49L76 49L76 51L74 51Z",color:"#135"});
  p.shots[1].motion="slide";
  p.shots.push({...p.shots[1],caption:"The pin returns."});
  return p;
}

export const pinStudy={
  title:"Impact printing",paper:"#fff",
  parts:[
    {id:"case",label:"Housing",role:"shell",path:"M5 10L52 10L52 90L5 90Z",color:"#569"},
    {id:"tip",label:"Print pin",role:"inside",path:"M20 45L40 45L40 55L20 55Z",color:"#246"},
    {id:"ink",label:"Fixed ribbon",role:"body",path:"M70 30L73 30L73 70L70 70Z",color:"#714"}
  ],
  shots:[
    {view:"wide",focus:"case",caption:"The housing guides the pin."},
    {view:"section",focus:"tip",caption:"The ribbon stands ahead of the print pin."},
    {view:"close",focus:"printPin",motion:"slide",axis:"x",meet:"fixed_ribbon",caption:"The pin strikes the ribbon and retracts."}
  ]
};
