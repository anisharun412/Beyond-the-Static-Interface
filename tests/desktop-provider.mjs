// Deterministic upstream for debug installed-executable tests. This adapter
// has no HTTP client. The real CLI, SDK, private pipes, controller and DB run.
export function offlineProvider(handoff,utterance){
  const readme=[
    "## From commit to CI",
    "",
    "A **push** starts a workflow. The runner checks out the commit and runs the tests.",
    "",
    "### Verify the change",
    "",
    "1. Check the `build` job.",
    "2. Open the first failed step.",
    "",
    "| Stage | Result |",
    "| --- | --- |",
    "| Build | Passed |",
    "| Tests | Failed |",
    "",
    "```sh","npm test","```",
    "",
    "> Reproduce the failing step locally.",
    "",
    "- [x] Inspect the log",
    "- [ ] Re-run the tests"
  ].join("\n");
  const eclipse=/eclipse/i.test(utterance);
  const follow=/second stage/i.test(utterance);
  const steps=eclipse?["Approach","Alignment","Separation"]:["Push commit","Run tests","Publish report"];
  const detail=eclipse?"The Moon crosses the line of sight.":"A failed assertion stops the test job.";
  return async body=>{
    if (utterance==="How does an eclipse work?" && body.output_config?.effort!=="high")
      throw new Error("High reasoning effort did not reach the provider");
    const results=body.messages.flatMap(m=>Array.isArray(m.content)?m.content:[]).filter(b=>b.type==="tool_result");
    const number=results.length+(handoff.continuation?.nextOrdinal ?? 1);
    if(number===2 && /pause at the first beat/i.test(utterance)){
      await new Promise(resolve=>setTimeout(resolve,6000));
    }
    const revision=results.length?JSON.parse(results.at(-1).content).revision:handoff.revision;
    const source=handoff.scope?.nodeId ?? handoff.nodes.find(n=>n.kind==="diagram")?.id;
    const create=number===1&&!follow;
    const op=follow?{type:"update",id:source,content:{type:"spawn_flow",steps:["Push commit","Inspect assertion","Publish report"]}}:
      create?{type:"create",alias:"sequence",content:{type:"spawn_flow",steps}}:
      {type:"create",alias:"detail",cause:"@sequence",content:{type:"spawn_prose",text:detail}};
    const cell = handoff.scope?.dataCell;
    if (cell && !JSON.stringify(body.messages).includes(cell.ref.snapshotId)) {
      throw new Error("The selected snapshot did not reach the provider");
    }
    const story = /illustrated water cycle/i.test(utterance);
    const drawings = /custom constellation/i.test(utterance);
    const edit = /change the star/i.test(utterance);
    const schema=/draw a shop schema/i.test(utterance);
    const rename=/add shipping/i.test(utterance);
    if(rename && !handoff.nodes.some(n=>n.id===source && n.mermaid?.code.includes("CUSTOMER")))throw Error("Missing diagram selection");
    const code="erDiagram\n CUSTOMER ||--o{ PURCHASE : places\n CUSTOMER {\n int id PK\n string email\n }\n PURCHASE {\n int id PK\n int customer_id FK\n }";
    const garden=/garden exchange/i.test(utterance);
    const zoom=/magnify the roots/i.test(utterance);
    const earlier=handoff.nodes.find(n=>n.id===source)?.stage;
    if(zoom && (!earlier || handoff.scope.regionId!=="cue-1-root")) throw Error("Missing actor and cue");
    const gardenStage={
      type:"spawn_stage",title:"A growing garden",background:"#f6f5e9",
      actors:[{id:"seed",label:"Seed",glyph:"S",color:"#ffb475",shape:"diamond"},
        {id:"root",label:"Roots",layers:[{path:"M50 8V58L28 88M50 55L75 91",stroke:"#76482f",draw:true,width:6}]},
        {id:"leaf",label:"Leaves",color:"#6dc893",layers:[{path:"M22 84Q4 22 89 14Q98 83 22 84Z",fill:"#399775"},{path:"M10 94L68 37",stroke:"#144338",draw:true,width:4}]},
        {id:"water",label:"Rain",glyph:"H₂O",shape:"pill",color:"#8ecdfa"},
        {id:"sun",label:"Sunlight",glyph:"☀",color:"#ffcd54"},
        {id:"soil",label:"Soil",shape:"tile",glyph:"N",color:"#e6b18f"}],
      cues:[{caption:"A seed takes up water.",rows:[["seed","water"]],routes:[{from:"water",to:"seed"}]},
        {caption:"Roots take up water and minerals while leaves capture sunlight.",rows:[["sun","leaf","water"],["seed","root","soil"]],focus:"root",
          routes:[{from:"sun",to:"leaf",label:"Energy"},{from:"soil",to:"root",label:"Minerals"}]},
        {caption:"Water travels up to the leaves.",rows:[["leaf"],["root"]],routes:[{from:"root",to:"leaf",label:"Water"}]}]};
    const block=garden || zoom ? results.length ? {type:"text",text:"Garden ready."} :
      {type:"tool_use",name:"mcp__scene__submit_beat",id:"toolu_garden",input:{version:1,beatNo:1,baseRev:revision,
        ops:[zoom?{type:"update",id:source,content:{type:"spawn_stage",...earlier,title:"Roots in detail",
          cues:[...earlier.cues,{rows:[["root"]],caption:"Fine root hairs increase the absorbing surface."}]}}:
          {type:"create",alias:"growth",content:gardenStage}]}}
      : schema || rename ? results.length ? {type:"text",text:"Schema ready."}
      : {type:"tool_use",name:"mcp__scene__submit_beat",id:"toolu_diagram",input:{
          version:1,beatNo:1,baseRev:revision,ops:rename?
            [{type:"update",id:source,content:{type:"spawn_diagram",title:"Shipping model",code:code+"\n PURCHASE ||--o| SHIPMENT : ships"}}]:
            [{type:"create",alias:"delivery",content:{type:"spawn_diagram",title:"Delivery path",code:"flowchart TD\n A[Store] --> B[Queue] --> C[Delivery]"}},
            {type:"create",alias:"orders",content:{type:"spawn_diagram",title:"Shop schema",code}}]}}
      : drawings || edit ? results.length ? {type:"text",text:"The constellation is visible."}
      : {type:"tool_use",name:"mcp__scene__submit_beat",id:"toolu_freeform",input:{
        version:1,beatNo:1,baseRev:revision,ops:edit ? [
          {type:"update",id:source,content:{type:"spawn_visual",title:"Golden star",layers:[{circle:[50,50,30],fill:"#ebb529"}]}}
        ] : [
          {type:"create",alias:"star",content:{type:"spawn_visual",title:"Blue star",layers:[
            {path:"M50 6L62 38L95 42L70 63L78 95L50 75L22 95L30 63L5 42L38 38Z",fill:"#237dd4",frames:[[0,0,90,20,10]]}]}},
          {type:"create",alias:"ray",cause:"@star",content:{type:"spawn_visual",title:"Light in transit",layers:[
            {path:"M6 50Q27 9 50 50T94 50",stroke:"#9243ab",width:4,draw:true}]}},
          {type:"create",alias:"observer",cause:"@ray",content:{type:"spawn_visual",title:"Light received",layers:[
            {circle:[50,50,35],fill:"#265c72"},{circle:[39,32,8],fill:"#fff",delay:50}]}}
        ]}}
      : story ? results.length ? {type:"text",text:"The water returns to the sea."}
      : {type:"tool_use",name:"mcp__scene__submit_beat",id:"toolu_story",input:{
        version:1,beatNo:1,baseRev:revision,ops:[{type:"create",alias:"water",content:{
          type:"spawn_story",title:"How water circulates",relation:"cycle",stages:[
            {label:"Evaporation",symbol:"sun"},{label:"Condensation",symbol:"cloud",detail:"Vapor forms droplets."},
            {label:"Rainfall",symbol:"rain"},{label:"Collection",symbol:"water"}
          ]}}]}}
      : utterance==="Walk me through a CI check."
      ? {type:"text",text:readme}
      : utterance==="Check inert response content"
      ? {type:"text",text:'<img src="https://example.invalid/test" onerror="window.unsafe=true">\n\n[Unsafe](javascript:alert) ![Illustration](https://example.invalid/diagram)'}
      : utterance.trim().toLowerCase()==="hi"
      ? {type:"text",text:"Hello! What would you like to explore?"}
      : cell ? results.length
      ? {type:"text",text:JSON.parse(results[0].content).text+" · snapshot "+cell.ref.snapshotId}
      : {type:"tool_use",name:"mcp__scene__read_selection",id:"toolu_cell_1",input:{}}
      : !body.tools?.length || number>(follow?1:2)?{type:"text",text:follow?"Updated the existing stage.":detail}:
      {type:"tool_use",name:"mcp__scene__submit_beat",id:"toolu_beat_"+number,input:{version:1,beatNo:number,baseRev:revision,ops:[op]}};
    const stop_reason=block.type==="text"?"end_turn":"tool_use";
    const message={id:"msg_desktop_"+number,type:"message",role:"assistant",model:body.model,
      content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:10,output_tokens:0}};
    if(!body.stream)return Response.json({...message,content:[block],stop_reason});
    const events=[{type:"message_start",message},
      {type:"content_block_start",index:0,content_block:block.type==="text"?{type:"text",text:""}:{...block,input:{}}},
      {type:"content_block_delta",index:0,delta:block.type==="text"?{type:"text_delta",text:block.text}:
        {type:"input_json_delta",partial_json:JSON.stringify(block.input)}},
      {type:"content_block_stop",index:0},{type:"message_delta",delta:{stop_reason,stop_sequence:null},usage:{output_tokens:5}},
      {type:"message_stop"}];
    return new Response(events.map(e=>"event: "+e.type+"\ndata: "+JSON.stringify(e)+"\n\n").join(""));
  };
}
