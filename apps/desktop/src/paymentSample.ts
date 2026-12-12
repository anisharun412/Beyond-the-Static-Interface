import type { createCatalog, Stage, Visual } from "@ls/catalog";
import type { SceneItem } from "@ls/presentation";

const bank=(fill:string):Visual["layers"]=>[
  {path:"M8 36L50 10L92 36Z",fill,frames:[[0,-12,0,95,0]]},
  {circle:[50,26,5],fill:"#102238"},
  {path:"M20 45V75 M40 45V75 M60 45V75 M80 45V75",stroke:"#f4f5ff",width:10,draw:true},
  {path:"M9 85H91",stroke:fill,width:8,draw:true,delay:30},
];
const app=(color:string):Visual["layers"]=>[
  {path:"M31 8H69Q79 8 79 18V82Q79 92 69 92H31Q21 92 21 82V18Q21 8 31 8Z",fill:"#122939",stroke:color,width:4},
  {path:"M44 17H56 M44 83H56",stroke:"#fff",width:3},
  {circle:[50,50,21],fill:color,frames:[[0,0,0,5,0],[0,0,0,112,100]]},
  {path:"M40 50L47 57L61 42",stroke:"#122939",width:4,draw:true,delay:46},
];
const cast=[["-","debit","-"],["app","switch","merchant"],["-","credit","-"]];
const network:Stage={
  title:"A payment in motion",background:"#0c1729",
  actors:[
    {id:"price",label:"At the counter",color:"#fcd181",shape:"pill",glyph:"₹80"},
    {id:"app",label:"Your app",color:"#5ce4d3",layers:app("#5ce4d3")},
    {id:"switch",label:"Payment network",color:"#aca3ff",layers:[
      {circle:[50,50,44],fill:"#5142bc",stroke:"#afa7ff",width:2},
      {circle:[50,50,36],stroke:"#bfb1ff",draw:true},
      {path:"M27 42H73L60 29 M73 58H27L40 71",stroke:"#fff",width:5,draw:true,delay:22}
    ]},
    {id:"merchant",label:"Shop app",color:"#fdd483",layers:app("#fdd483")},
    {id:"debit",label:"Your bank",color:"#66cbfa",layers:bank("#66cbfa")},
    {id:"credit",label:"Shop bank",color:"#fda78a",layers:bank("#fda78a")},
    {id:"paid",label:"Received",color:"#5ce4d3",shape:"orb",glyph:"✓"}
  ],
  cues:[
    {rows:[["price","app"]],caption:"You approve an ₹80 payment. How does the shop know it succeeded?",routes:[{from:"price",to:"app",label:"Approve"}]},
    {rows:[["app","switch","merchant"]],caption:"In this simplified example the network first checks where to route the payment.",
      routes:[{from:"app",to:"switch",label:"Request"},{from:"switch",to:"merchant",label:"Look up"},{from:"merchant",to:"switch",label:"Address"}]},
    {rows:cast,focus:"debit",caption:"Your bank checks the request. If approved, it debits your account.",
      routes:[{from:"app",to:"switch",label:"Pay ₹80"},{from:"switch",to:"debit",label:"Debit"},{from:"debit",to:"switch",label:"Approved"}]},
    {rows:cast,focus:"credit",caption:"The network asks the shop’s bank to credit the matching amount.",
      routes:[{from:"debit",to:"switch",label:"Approved"},{from:"switch",to:"credit",label:"Credit"},{from:"credit",to:"switch",label:"Credited"}]},
    {rows:cast,focus:"switch",caption:"Both apps receive a result. The notifications describe the transfer, they don’t move the money.",
      routes:[{from:"credit",to:"switch"},{from:"switch",to:"merchant",label:"Received"},{from:"switch",to:"app",label:"Paid"}]},
    {rows:[["merchant","paid"]],focus:"paid",caption:"The shop sees a confirmed payment. The banks keep the account records."}
  ]
};

export function paymentSample(catalog:Awaited<ReturnType<typeof createCatalog>>):SceneItem[] {
  const content=catalog.stageRef && catalog.resolve(catalog.stageRef,network);
  if(!content) throw new Error("Invalid stage sample");
  return [{...content,id:"example-payment",source:"Sample",intentQ:800,intentAtMs:0}];
}
