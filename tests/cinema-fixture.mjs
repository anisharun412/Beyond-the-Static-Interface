export const cinema={
  title:"From spark to light",background:"#12203b",
  scenery:[{path:"M0 84 Q32 51 62 75 T100 62 V100 H0 Z",fill:"#283655",frames:[[0,9,0,100,100]]}],
  actors:[
    {id:"arc",label:"Spark",layers:[{path:"M65 4 L14 58 H44 L34 96 L87 39 H56 Z",fill:"#ffc95e",
      frames:[[0,-6,-5,94,85],[0,3,3,100,100]]}]},
    {id:"lamp",label:"Lamp",layers:[{circle:[50,43,34],stroke:"#8fb8dc",width:4},
      {path:"M38 77 H62 V90 H38 Z",fill:"#9cb3c4"}]}
  ],
  cues:[{caption:"The spark reaches the lamp.",camera:"track",
    routes:[{from:"arc",to:"lamp",cargo:[{circle:[50,50,4],fill:"#ffca71"}]}],
    changes:[{id:"lamp",layers:[{circle:[50,43,34],fill:"#ffefb0"},{path:"M38 77 H62 V90 H38 Z",fill:"#9cb3c4"}]}]},
    {caption:"The lamp glows.",camera:"push",focus:"lamp"},
    {caption:"The full scene returns.",camera:"pull",rows:[["lamp","arc"]]}]
};
