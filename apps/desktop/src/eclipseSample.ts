import type { createCatalog, Stage, Visual } from "@ls/catalog";
import type { SceneItem } from "@ls/presentation";

// A schematic view along the line of sight. The corona is stationary.
export function eclipseSample(catalog:Awaited<ReturnType<typeof createCatalog>>):SceneItem[] {
  const sky="#080f21";
  const layers:Visual["layers"]=[];
  // Starlight and fine radial streamers, generated in illustration coordinates.
  for(let group=0;group<3;group++) {
    const stars=Array.from({length:43},(_,i)=>{
      const n=group*43+i+1;
      return "M"+(2+Math.round((Math.sin(n*734.32)+1)*78))+" "+(n*n*37%97+1)+"h.05";
    }).join("");
    layers.push({path:stars,stroke:["#4f638c","#b5caec","#8096b9"][group],width:.23+group*.1});
  }
  for(let i=0;i<11;i++) layers.push({circle:[80,50,22+i*1.9],stroke:
    ["#fffdd7","#ffd690","#faaa57","#d96d36","#994a37","#65313b","#46233a","#301c35","#221932","#16142b","#101229"][i],width:2.25});
  for(let j=0;j<4;j++) {
    const path=Array.from({length:24},(_,i)=>{
      const a=(i*4+j)*Math.PI/48;
      const at=(r:number)=>(80+r*Math.cos(a)).toFixed(1)+" "+(50+r*Math.sin(a)).toFixed(1);
      return "M"+at(22)+"L"+at(26+Math.cos(4*a)*3+(i*7+j)%8);
    }).join("");
    layers.push({path,stroke:["#ffbe70","#f5754b","#fff0ab","#f99046"][j],width:.13+j*.025});
  }
  layers.push({circle:[80,50,22],fill:"#fff4c1"},
    {path:"M59 45Q51 37 60 36T71 30 M95 66Q102 72 105 64T101 55",stroke:"#ffd899",width:.65,draw:true});
  const moon=(dx:number):Visual["layers"]=>[
    ...layers,
    {circle:[80+dx,50,22.4],fill:sky,stroke:"#fff6c7",width:.22,frames:[[-54,0,0,100,100]]}
  ];
  const stage:Stage={
    title:"When the Sun disappears",background:sky,
    actors:[
      {id:"transit",label:"Totality",layers:moon(0)},
      {id:"return",label:"Sunlight returns",layers:moon(54)},
      {id:"disk",label:"Bright surface",color:"#ffcc64",glyph:"☀"},
      {id:"shadow",label:"Moon",layers:[{circle:[50,50,42],fill:"#121d34",stroke:"#bdc9ec",width:2}]},
      {id:"halo",label:"Outer atmosphere",layers:[{circle:[50,50,34],stroke:"#fd9961",width:10},{circle:[50,50,30],stroke:"#fff1af",width:3}]}
    ],
    cues:[
      {rows:[["transit"]],shot:[80,50,1],seconds:7,caption:"From the right spot on Earth, the Moon can slide across the entire bright face of the Sun."},
      {rows:[["transit"]],shot:[100,44,2.4],caption:"Look along the rim. Blocking that glare reveals the much fainter outer atmosphere, the corona."},
      {rows:[["transit"]],shot:[80,50,1],caption:"The corona was there all along. Only our view of the bright surface has changed."},
      {rows:[["return"]],shot:[80,50,1],seconds:6,caption:"As the Moon moves on, the Sun’s bright surface comes back into view."},
      {rows:[["disk","shadow","halo"]],caption:"Three parts explain the effect. A bright surface, a foreground Moon and a faint glowing atmosphere."}
    ]
  };
  const content=catalog.stageRef && catalog.resolve(catalog.stageRef,stage);
  if(!content) throw new Error("Invalid eclipse sample");
  return [{...content,id:"example-eclipse",source:"Sample",intentQ:800,intentAtMs:0}];
}
