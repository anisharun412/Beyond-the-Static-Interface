import type {createCatalog} from "@ls/catalog";
import type {SceneItem} from "@ls/presentation";

// A local example sent through exactly the same resolver as a generated scene.
export const tide = {
  title:"Tide explorer", views:["Low tide","Rising","High tide"],
  background:"#f7f4ea", accent:"#127876", font:"serif",
  parts:[
    {id:"coast",kind:"row"},
    {id:"harbor",parent:"coast",kind:"art",text:[
      "Low water exposes the rocks below the lighthouse.",
      "Incoming water covers the lower rocks.",
      "High water reaches the foot of the cliff."
    ], layers:[
      {path:"M0 0 H100 V100 H0 Z",fill:"#79bcbc",fadeTo:"#ffdfa2"},
      {circle:[66,32,13],fill:"#fff1b7",frames:[[0,14,0,65,0]]},
      {path:"M0 50 L23 42 L47 53 L80 43 L100 49 V78 H0 Z",fill:"#639e9f"},
      {path:"M0 56 Q39 61 58 56 T100 54 V100 H0 Z",fill:"#428f91",fadeTo:"#124b62"},
      {path:"M0 32 L15 36 L30 45 L34 57 L56 74 L0 84 Z",fill:"#193c43"},
      {path:"M0 32 L15 36 L30 45 L24 46 L12 41 L0 40 Z",fill:"#778449"},
      {path:"M14 39 L17 17 H22 L25 43 Z",fill:"#fff4d2"},
      {path:"M16 25 H23 L24 31 H15 Z M15 17 H24 V19 H15 Z M14 13 L19.5 9 L25 13 Z",fill:"#bf4835"},
      {path:"M16 13 H23 V17 H16 Z",fill:"#172e3a"},
      {path:"M18 14 H21 V16 H18 Z",fill:"#ffdd79"},
      {path:"M34 26 Q37 24 40 28 Q42 24 46 25 M47 20 Q49 19 51 22 Q52 19 55 19",stroke:"#143842",width:.65,draw:true},
      {path:"M0 69 L19 61 L27 71 L44 67 L55 75 L74 69 L100 78 V100 H0 Z",fill:"#ac825d"},
      {path:"M0 82 Q14 79 35 82 T67 82 T100 82 V130 H0 Z",fill:"#42b4ae",fadeTo:"#0b475c",
        poses:[[0,0,0,100,100],[0,-11,0,100,100],[0,-23,0,100,100]]},
      {path:"M0 82 Q14 79 35 82 T67 82 T100 82 M18 88 H29 M56 86 H79 M42 92 H53",stroke:"#bdede0",width:.8,draw:true,
        poses:[[0,0,0,100,100],[0,-11,0,100,100],[0,-23,0,100,100]]},
    ]},
    {id:"details",parent:"coast",kind:"stack"},
    {id:"station",parent:"details",kind:"label",text:"North Point  /  Sample readings"},
    {id:"height",parent:"details",kind:"value",text:["0.4 m","1.6 m","2.8 m"]},
    {id:"range",parent:"details",kind:"meter",text:"Tidal range covered",level:[0,50,100],after:"height"},
    {id:"shore",parent:"details",kind:"body",text:[
      "The water is at its lowest. A ridge of brown rock stretches out from the cliff.",
      "The water has risen 1.2 metres. Only the highest rocks are still visible.",
      "The water is 2.4 metres above low tide. The ridge is now submerged."
    ]},
  ]
} as const;

export function tideSample(catalog:Awaited<ReturnType<typeof createCatalog>>):SceneItem[] {
  const content = catalog.compositionRef && catalog.resolve(catalog.compositionRef,tide);
  if (!content) throw Error("Invalid tide sample");
  return [{...content,id:"example-tides",source:"Sample",intentQ:800,intentAtMs:0}];
}
