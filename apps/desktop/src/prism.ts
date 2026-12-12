import type { createCatalog, Visual } from "@ls/catalog";
import type { SceneItem } from "@ls/presentation";

// Local example using exactly the same drawing data as submit_beat.
export function prismSample(catalog:Awaited<ReturnType<typeof createCatalog>>):SceneItem[] {
  const colors=["#e95838","#f58d22","#f6bd28","#24a985","#218adc","#6950b6"];
  const white:Visual = {
    title:"White light",caption:"A single beam carries many wavelengths.",
    layers:[
      {circle:[45,50,39],fill:"#fff2cd",frames:[[0,0,0,30,0]]},
      ...Array.from({length:16},(_,i)=>{
        const point=(r:number)=>[45+Math.round(r*Math.cos(i*Math.PI/8)),50+Math.round(r*Math.sin(i*Math.PI/8))].join(" ");
        return {path:"M"+point(28)+" L"+point(i%2 ? 32 : 37),stroke:"#da8321",width:1.6,draw:true};
      }),
      {circle:[45,50,23],fill:"#ffb226",frames:[[0,0,0,45,0],[0,0,0,110,100]]},
      {path:"M26 54 Q46 64 64 39 Q63 72 36 69Z",fill:"#f5921e"},
      {path:"M30 45 Q33 35 43 34",stroke:"#ffea9f",width:4,draw:true},
      {path:"M50 50H97",stroke:"#dd9c2b",width:5,draw:true,delay:35},
      {path:"M50 50H97",stroke:"#fff",width:3,draw:true,delay:35}
    ]
  };
  const glass:Visual = {
    title:"Inside the prism",caption:"Glass bends violet light more than red.",
    layers:[
      {path:"M12 80L51 86L95 80L53 76Z",fill:"#d6e8e6"},
      {path:"M52 10L90 76L67 82L14 76Z",fill:"#b6e8e3",stroke:"#1a626b"},
      {path:"M52 10L67 82L90 76Z",fill:"#71bbb9",stroke:"#1a626b",width:1},
      {path:"M52 10L14 76L67 82Z",fill:"#ddf7f3",stroke:"#235e71",width:1},
      {path:"M50 23L24 69L38 69Z",fill:"#fff"},
      {path:"M4 43H33",stroke:"#eaad37",width:4,draw:true},
      {path:"M4 43H33",stroke:"#fff",width:2,draw:true},
      ...colors.map((stroke,i)=>({path:`M33 43L${76+i} ${51+2*i} L97 ${55+4*i}`,stroke,width:1.8,draw:true,delay:30+i*4}))
    ]
  };
  const spectrum:Visual = {
    title:"A visible spectrum",caption:"The colors emerge at different angles.",
    layers:[
      {circle:[52,50,41],fill:"#e7f0f3"},
      ...colors.map<Visual["layers"][number]>((fill,i)=>({path:`M5 50 L88 ${13+i*12} V${24+i*12}Z`,fill,
        frames:[[0,0,(3-i)*10,60,0]],delay:i*8})),
      {path:"M7 43L89 7 M7 57L89 90",stroke:"#33676c",width:.7,draw:true}
    ]
  };
  return [white,glass,spectrum].map((props,i)=>{
    const content=catalog.resolve(catalog.refFor("portal"),props);
    if (!content) throw new Error("Invalid sample drawing");
    return {...content,id:"light-"+i,...(i && {causeOf:"light-"+(i-1)}),source:"Sample",intentQ:800,intentAtMs:0};
  });
}
