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
