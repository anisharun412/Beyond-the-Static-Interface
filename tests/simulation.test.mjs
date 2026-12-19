import test from "node:test";
import assert from "node:assert/strict";
import {simulate,likelySystem} from "../services/scene-controller/src/simulation/index.ts";
import {verifySimulation} from "../services/scene-controller/src/simulation/verify.ts";
import {arm,runCollection,runTcp,slider,uartBits} from "@ls/simulation";
import {limitBeatRepairs} from "../services/scene-controller/windows-turn.mjs";
import {chatCompletions} from "../services/scene-controller/chat-completions.mjs";
import {createCatalog,regionRanges} from "@ls/catalog";
import {SceneController} from "@ls/scene-controller";
import {emptyScene,replay} from "@ls/core";
import {batch,fixture} from "./scene-fixture.mjs";
import {drawModel,drawSimulation} from "../services/agent-runtime/src/author.ts";
import {simulateModel} from "../services/scene-controller/src/simulation/model.ts";
import {cache,circuit,cooling} from "./model-fixtures.mjs";
import {layouts} from "./bound-layouts.mjs";
import {auditBindings} from "../services/scene-controller/src/simulation/bindings.ts";

const stack={kind:"stack",operations:["push 2","push 7","pop"]};
const queue={kind:"queue",operations:["enqueue A","enqueue B","dequeue"],capacity:4,paired:true};
const tcp={kind:"tcp",start:1000,sent:300,window:1000,ack:1300};
const mark=(frame,key)=>frame.find(m=>m[1]===key);
const close=(a,b,tolerance=.015)=>assert.ok(Math.abs(a-b)<tolerance,a+" vs "+b);
const tools=[{name:"mcp__scene__submit_beat"}];
const beat=program=>({version:1,beatNo:1,baseRev:0,ops:[{type:"create",alias:"demo",content:{type:"simulate_system",program}}]});

test("stored item count, operation count and the returned stack value have separate bindings",()=>{
  const [scene]=simulate(stack);
  const frame=scene.frames.at(-1);
  assert.equal(mark(frame,"size")[4],"Size 1");
  assert.equal(mark(frame,"op")[4],"Operations 3");
  assert.equal(mark(frame,"result")[4],"Result 7");
  assert.equal(mark(frame,"item1v")[4],"2");
  assert.equal(mark(frame,"item2v")[4],"7");
  assert.ok(mark(frame,"item2v")[2]>mark(frame,"returnTray")[2]);
  assert.ok(mark(frame,"item1v")[2]<mark(frame,"returnTray")[2]);
  assert.match(scene.steps.at(-1),/Top is 2. Size is 1/);
  const [fifo,meter]=simulate(queue);
  assert.equal(mark(fifo.frames.at(-1),"item2v")[4],"B");
  assert.equal(mark(meter.frames.at(-1),"free")[4],"Free 3");
  assert.equal(mark(meter.frames.at(-1),"number")[4],"1");
});

test("enumerate bounded stack and FIFO histories against an independent insertion log",()=>{
  let checked=0;
  for(const kind of ["stack","queue"])for(const capacity of [1,2,4]){
    const add=kind==="stack"?"push A":"enqueue A",remove=kind==="stack"?"pop":"dequeue";
    for(let n=0;n<3**6;n++){
      const ops=[...n.toString(3).padStart(6,"0")].map(i=>[add,remove,"peek"][i]);
      const states=runCollection({kind,operations:ops,capacity});
      const alive=new Set();
      for(const [i,op] of ops.entries()){
        const s=states[i+1];
        const head=kind==="stack"?[...alive].at(-1):[...alive][0];
        assert.equal(!!s.blocked,op===add?alive.size===capacity:!head);
        if(op===add && alive.size<capacity)alive.add("item"+(i+1));
        if(op!==add)assert.equal(s.result?.id,head);
        if(op===remove)alive.delete(head);
        assert.deepEqual(s.items.map(item=>item.id),[...alive]);
        checked++;
      }
    }
  }
  assert.equal(checked,26244);
  for(let capacity=1;capacity<=8;capacity++)for(let n=1;n<=Math.min(capacity,6);n++){
    assert.doesNotThrow(()=>simulate({kind:"stack",capacity,operations:[...Array(n).fill("push 123456"),"pop"]}));
  }
  for(const kind of ["stack","queue"])for(const capacity of [1,8]){
    const element=kind==="stack"?"push 123456":"enqueue 123456";
    assert.doesNotThrow(()=>simulate({kind,capacity,paired:true,operations:Array(7).fill(element)}));
  }
});

test("TCP conserves send credit, half-open edges and cumulative ACK bounds",()=>{
  for(const ack of [1000,1123,1300]){
    const states=runTcp({...tcp,ack});
    for(const s of states){
      assert.equal(s.right-s.left,1000);
      assert.equal(s.flight+s.available,1000);
    }
    assert.equal(states[2].flight,1300-ack);
  }
  const [scene]=simulate(tcp);
  assert.equal(mark(scene.frames[2],"interval")[4],"[1300, 2300)");
  assert.equal(mark(scene.frames[2],"flight")[4],"In flight 0");
  for(const bad of [{sent:1001},{ack:999},{ack:1301}])assert.throws(()=>simulate({...tcp,...bad}));
});

test("UART signal reconstructs every possible byte and pairs data with the line",()=>{
  for(let byte=0;byte<256;byte++){
    const bits=uartBits(byte);
    assert.equal(bits[0],0);assert.equal(bits[9],1);
    assert.equal(parseInt(bits.slice(1,9).reverse().join(""),2),byte);
  }
  for(const byte of [0,65,255]){
    const [register,scope]=simulate({kind:"uart",byte});
    const bits=uartBits(byte);
    for(const [i,k] of [0,2,4,6,8,9].entries()){
      assert.equal(mark(register.frames[i],"tx")[4],"TX "+bits[k]);
      const sample=mark(scope.frames[i],"sample");
      const points=scope.tracks.find(t=>t.frame===i && t.id==="sample").points;
      assert.equal(sample[3]+points.at(-1)[1],bits[k]?76:149);
      assert.equal(sample[2]+points.at(-1)[0],51+42*k);
      for(let n=1;n<points.length;n++)if(points[n-1][1]!==points[n][1])
        assert.equal(points[n-1][0],points[n][0]);
    }
  }
});

test("link constraints and companion cursors agree at every sampled pose",()=>{
  for(const ratio of [2,3,5]){
    const [rig,graph]=simulate({kind:"crank",rodRatio:ratio});
    for(let i=0;i<4;i++)for(let k=0;k<=12;k++){
      const theta=90*(i+k/12),{x,pin,travel}=slider(theta,ratio);
      close(Math.hypot(pin[0]-112,pin[1]-120),41);
      close(Math.hypot(pin[0]-x,pin[1]-120),41*ratio);
      const track=rig.tracks.find(t=>t.frame===i && t.members?.includes("slider"));
      close(track.points[k][0]+112+41*ratio,x);
      const dot=graph.tracks.find(t=>t.frame===i && t.id==="point");
      close(dot.points[k][1]+115,172-115*travel/82);
    }
  }
  const [rig,graph]=simulate({kind:"arm"});
  for(let i=0;i<3;i++)for(let k=0;k<=12;k++){
    const u=(i+k/12)/3,t=u*u*(3-2*u);
    const {joint,tip}=arm({kind:"arm"},t);
    close(Math.hypot(joint[0]-210,joint[1]-193),84);
    close(Math.hypot(joint[0]-tip[0],joint[1]-tip[1]),62);
    const [x,y]=rig.tracks.find(t=>t.frame===i && t.members?.includes("load")).points[k];
    close(x+210,tip[0]);close(y+193,tip[1]);
    close(graph.tracks.find(t=>t.frame===i && t.id==="point").points[k][1]+115,172-115*t);
  }
  assert.throws(()=>simulate({kind:"arm",from:[0,-90]}));
});

test("reject contradictory evidence, scripts and unsupported operations before any host write",async()=>{
  for(const [p,prompt] of [[{...stack,size:3}], [{...stack,draw:"throw Error()"}],
    [{...stack,operations:["dequeue"]}],[{...queue,capacity:0}],[{kind:"crank",rodRatio:1}],
    [{kind:"uart",byte:64},"UART 0x41"],[stack,"push 2, push 8, pop"],[tcp,"ACK 1250"]]){
    assert.throws(()=>simulate(p,prompt));
  }
  for(const input of [beat({...stack,size:3}),{...beat(stack),ops:[...beat(stack).ops,...beat(queue).ops]}]){
    assert.ok((await limitBeatRepairs(()=>assert.fail())(input)).error);
  }
  const text="Explain a stack push and pop in text only.";
  assert.equal(likelySystem(text),undefined);
  assert.ok((await limitBeatRepairs(()=>assert.fail(),text)(beat(stack))).error);
});

test("semantic review catches plausible but incorrect readouts and desynchronized poses",()=>{
  for(const [p,corrupt] of [
    [stack,v=>mark(v[0].frames.at(-1),"size")[4]="Size 3"],
    [queue,v=>mark(v[1].frames.at(-1),"free")[4]="Free 2"],
    [tcp,v=>mark(v[0].frames[2],"interval")[4]="[1300, 2299)"],
    [{kind:"uart",byte:65},v=>mark(v[1].frames[2],"value1")[4]="0"],
    [{kind:"arm"},v=>v[0].tracks[0].points[5][2]+=15],
    [{kind:"crank"},v=>v[1].tracks[1].points[9][1]+=3]
  ]){
    const views=simulate(p);
    corrupt(views);
    assert.throws(()=>verifySimulation(p,views),/disagrees/);
  }
  assert.throws(()=>simulate(stack,"Push 2, push 7, pop and pop."));
  assert.throws(()=>simulate(queue,"Enqueue A, enqueue B and dequeue once in 6 slots."));
  for(const theme of ["paper","midnight"]){
    assert.doesNotThrow(()=>simulate({...stack,theme,accent:theme==="paper"?"#ffffff":"#101e35"}));
  }
});

test("verified paired snapshots are atomic and resolve selectable regions after replay",async()=>{
  const catalog=await createCatalog(...Array.from({length:14},(_,i)=>i.toString(16).repeat(64)));
  for(const p of [stack,queue,tcp,{kind:"uart",byte:65},{kind:"arm"},{kind:"crank"},...layouts,circuit,cache,cooling]){
    const {host,writer}=fixture();
    const admit=host.admit.bind(host);
    const display={epoch:"main",w:1440,h:900,boxW:620,boxH:140,bottom:24,generation:4,reducedMotion:false};
    host.admit=request=>({...admit(request),view:{display,sourceFrame:0,rendered:[]}});
    const controller=new SceneController(emptyScene("s"),host,writer,catalog);
    const submit=limitBeatRepairs(async b=>controller.submit(batch(b.ops.map(({alias,content,cause})=>{
      const {type,...props}=content;
      assert.equal(type,"spawn_studio");
      assert.equal(props.program,undefined);
      return {type:"spawn",component:catalog.studioRef,ref:alias,props,...(cause && {cause:{ref:"demo"}})};
    }))));
    const request=beat(p);
    if(!p.kind)request.ops[0].content.type="simulate_model";
    const drawing=p.kind?await drawSimulation(p):await drawModel(p);
    const r=await submit(request,[drawing]);
    const expected=p.kind?simulate(p,"",drawing):simulateModel(p,drawing).views;
    assert.equal(r.rev,expected.length);
    assert.equal(writer.ranges.length,1);
    const replayed=await replay(emptyScene("s"),writer.ranges,r.rev);
    assert.equal(replayed.nodes.size,expected.length);
    for(const node of replayed.nodes.values()){
      assert.deepEqual(node.props,expected.find(v=>v.title===node.props.title));
      const result=catalog.resolve(node.component,node.props);
      assert.ok(regionRanges(result,"focus").some(r=>r.id.startsWith("cue-1-")));
    }
  }
});

test("two authored layouts preserve computed facts despite guest mutations and conflicting names",async()=>{
  const p=layouts[0];
  const alt={...p,layout:`
    state.size=100;state.result='99';state.items=[];
    rect('size',30,40,100,129,'#12f');motion('size',t=>[50*t,0]);
    bind('result',340,84);bind('size',340,160);
    for(let j=0;j<state.span;j++)bind('slot'+j,111,180-60*j);
  `};
  const [first,meter]=simulate(p,"",await drawSimulation(p));
  const [second]=simulate(alt,"",await drawSimulation(alt));
  assert.deepEqual(first.steps,second.steps);
  for(const [i,frame] of second.frames.entries()){
    for(const key of ["size","result"])assert.equal(mark(frame,key)[4],mark(first.frames[i],key)[4]);
    assert.equal(second.tracks[i].id,"art-size");
  }
  const f=second.frames.at(-1);
  assert.equal(mark(f,"item1v")[4],"2");
  assert.equal(mark(f,"result")[4],"Result 7");
  assert.notEqual(mark(f,"item1v")[2],mark(first.frames.at(-1),"item1v")[2]);
  assert.equal(mark(meter.frames.at(-1),"bar-size")[4],140);
  mark(f,"size")[4]="Size 100";
  const output=await drawSimulation(alt);
  assert.throws(()=>auditBindings(alt,second,false,output[0].ports),/Incorrect computed label/);
  mark(meter.frames.at(-1),"bar-size")[4]+=1;
  assert.throws(()=>auditBindings(alt,meter,true,output[1].ports),/Incorrect meter/);
  mark(first.frames.at(-1),"item1v")[2]+=50;
  const original=await drawSimulation(p);
  assert.throws(()=>auditBindings(p,first,false,original[0].ports),/no longer matches/);
});

test("broker rejects missing bindings, art overlays posing as text and stolen tracks before submit",async()=>{
  const p=layouts[0];
  const output=await drawSimulation(p);
  for(const mutate of [
    g=>g[0].ports[2].pop(),
    g=>g[0].ports[0].push(g[0].ports[0][0]),
    g=>g[0].frames[1].push(["text","fraud",220,100,"Size 2","#fff",12]),
    g=>g[0].tracks=[{frame:0,id:"result",points:Array(13).fill([0,0,0,1,0])}],
    g=>g[0].ports[0][1][1]="constructor",
    g=>g[1].ports[1][0][2]=999,
    g=>g[0].frames.pop()
  ]){
    const forged=structuredClone(output);
    mutate(forged);
    const r=await limitBeatRepairs(()=>assert.fail())(beat(p),[forged]);
    assert.ok(r.error);
  }
  assert.throws(()=>simulate(p),/drawing failed/);
  await assert.rejects(drawSimulation({...p,layout:"process.exit()"}));
});

test("custom displays preserve duplicate insertion ids, partial TCP credit and UART order",async()=>{
  const [,fifo,tcp,uart]=layouts;
  const [q]=simulate(fifo,"",await drawSimulation(fifo));
  assert.equal(mark(q.frames.at(-1),"item1v"),undefined);
  assert.equal(mark(q.frames.at(-1),"item2v")[2],mark(q.frames[1],"item1v")[2]);
  const [t]=simulate(tcp,"",await drawSimulation(tcp));
  const f=t.frames.at(-1);
  assert.equal(mark(f,"interval")[4],"Window [1100, 2100)");
  close(mark(f,"bar-flight")[4],40);
  close(mark(f,"bar-free")[4],160);
  const [u]=simulate(uart,"",await drawSimulation(uart));
  for(const frame of u.frames){
    const bits=Array.from({length:10},(_,j)=>mark(frame,"bit"+j)[4]).join("");
    assert.equal(bits,"0100000101");
  }
});

test("art follows scaled physical poses at all 13 samples without changing the joints",async()=>{
  for(const p of layouts.slice(4)){
    const raw=await drawSimulation(p);
    const detached=structuredClone(raw);
    detached[0].frames[1][0][2]+=55;
    assert.throws(()=>simulate(p,"",detached),/Center your moving part/);
    if(p.kind==="crank"){
      const wrongShaft=structuredClone(raw);
      mark(wrongShaft[0].frames[0],"wheel")[2]+=100;
      assert.throws(()=>simulate(p,"",wrongShaft),/crank mount/);
    }
    const [v]=simulate(p,"",raw);
    for(const [i,frame] of v.frames.entries()){
      const attached=p.kind==="arm"?"art-parcel":"art-pump";
      const group=v.tracks.find(t=>t.frame===i && t.members?.includes(attached));
      const [x,y]=group.pivot;
      assert.ok(mark(frame,attached));
      for(const [k,[dx,dy]] of group.points.entries()){
        if(p.kind==="arm"){
          const t=(i+k/12)/3;
          const {tip}=arm(p,t*t*(3-2*t));
          close(x+dx,250+.82*(tip[0]-210));close(y+dy,182+.82*(tip[1]-193));
        }else{
          const s=slider((i+k/12)*90,3);
          close(x+dx,122+1.12*(s.x-112));close(y+dy,128);
          const cursor=v.tracks.find(t=>t.frame===i && t.id==="art-cursor");
          close(cursor.points[k][0],400*s.travel/82);
        }
      }
    }
    const out=await drawSimulation(p);
    const t=v.tracks.find(t=>t.members?.includes(p.kind==="arm"?"load":"slider"));
    t.points[6][0]+=3;
    assert.throws(()=>auditBindings(p,v,false,out[0].ports),/linkage pose/);
  }
});

for(const tool of ["simulate_model",tools[0].name])test("DeepSeek recovers a malformed "+tool+" engineering request without executing repeated art",async()=>{
  let requests=0;
  const prompt="How does a cache work?";
  const send=chatCompletions("https://example.test","fixture","deepseek-v4",async(_,opts)=>{
    const body=JSON.parse(opts.body);
    assert.equal(body.tools[0].function.name,"simulate_model");
    if(++requests===2){
      assert.equal(body.tools.length,1);
      for(const key of ["layout","companionLayout","art","accent","background"])
        assert.equal(body.tools[0].function.parameters.properties[key],undefined);
      assert.doesNotMatch(opts.body,/MALFORMED/);
    }
    return Response.json({choices:[{finish_reason:"tool_calls",message:{tool_calls:[
      {id:"m"+requests,type:"function",function:{name:requests===1?tool:"simulate_model",arguments:requests===1?"MALFORMED":JSON.stringify({...cache,art:cooling.art})}}
    ]}}]});
  },0,prompt);
  const response=await (await send({messages:[{role:"user",content:prompt}],system:"Auto",tools})).json();
  assert.equal(requests,2);
  const {program,type}=response.content[0].input.ops[0].content;
  assert.equal(type,"simulate_model");
  assert.equal(program.layout,undefined);
  assert.equal(program.art,undefined);
  assert.match(simulateModel(program).summary,/1 hit, 3 misses/);
});

test("malformed simulation repair gets one fresh input-only request, with no bad arguments replayed",async()=>{
  const prompt="Explain how a rotating crank moves a slider";
  for(const finish of ["length","tool_calls"]){
    let n=0;
    const send=chatCompletions("https://example.test","fixture","deepseek-v4",async(_,opts)=>{
      const req=JSON.parse(opts.body);
      n++;
      assert.ok(!opts.body.includes("MALFORMED"));
      if(n===3){
        assert.deepEqual(req.tools.map(t=>t.function.name),["simulate_system"]);
        assert.equal(req.tools[0].function.parameters.properties.layout,undefined);
        assert.match(req.messages[0].content,/Omit all drawing bodies/);
      }
      const args=n===1?JSON.stringify({kind:"crank",layout:"rig(10,10,1)"}):
        n===2?"MALFORMED":JSON.stringify({kind:"crank",paired:true});
      return Response.json({choices:[{finish_reason:n===2?finish:"tool_calls",message:{tool_calls:[
        {id:"c"+n,type:"function",function:{name:"simulate_system",arguments:args}}
      ]}}]});
    },0,prompt);
    const messages=[{role:"user",content:prompt}];
    const first=await (await send({messages,system:"Auto",tools})).json();
    messages.push({role:"assistant",content:first.content},{role:"user",content:[{
      type:"tool_result",tool_use_id:first.content[0].id,content:JSON.stringify({error:"Clipped rig"})
    }]});
    const recovered=await (await send({messages,system:"Auto",tools})).json();
    assert.equal(n,3);
    const beat=recovered.content[0].input;
    assert.deepEqual(beat.ops[0].content.program,{kind:"crank",paired:true});
    let text;
    await limitBeatRepairs(async()=>({revision:2,beatNo:1,nodeId:"a",refMap:{simulation:"a",output:"b"}}),
      prompt,value=>{text=value})(beat);
    assert.match(text,/standard simulation layout/);
  }
});

test("repeated layout rejections use only verified inputs and never rescue an invalid calculation",async()=>{
  let written,answer;
  const submit=limitBeatRepairs(async b=>{
    written=b;
    return {beatNo:1,revision:1,nodeId:"s",refMap:{demo:"s"}};
  },"Explain a stack. Push 4, push 9, then pop.",s=>{answer=s});
  const bad=beat({...stack,layout:"garbage"});
  const good=beat({kind:"stack",operations:["push 4","push 9","pop"],layout:"garbage"});
  assert.ok((await submit(good)).error);
  assert.ok((await submit(bad)).error);
  assert.equal(written,undefined);
  await submit(good);
  assert.equal(mark(written.ops[0].content.frames.at(-1),"result")[4],"Result 9");
  assert.match(answer,/Top is 4.*Size is 1/);
  assert.match(answer,/standard simulation layout/);
});

test("a second malformed simulation stops, while a plain chat never receives the shortcut",async()=>{
  let attempts=0;
  const bad=chatCompletions("https://example.test","fixture","deepseek-v4",async()=>{
    attempts++;
    return Response.json({choices:[{finish_reason:"tool_calls",message:{tool_calls:[
      {id:"broken",type:"function",function:{name:"simulate_system",arguments:"{"}}
    ]}}]});
  },0,"How does a crank move a piston?");
  const message={messages:[{role:"user",content:"How does a crank move a piston?"}],system:"Auto",tools};
  await assert.rejects(bad(message),e=>e.code==="provider_tool_arguments");
  assert.equal(attempts,2);
  const plain=chatCompletions("https://example.test","fixture","deepseek-v4",async(_,opts)=>{
    assert.ok(!JSON.parse(opts.body).tools.some(t=>t.function.name==="simulate_system"));
    return Response.json({choices:[{finish_reason:"stop",message:{content:"Text answer"}}]});
  },0,"How does a crank move a piston? Text only.");
  assert.equal((await (await plain(message)).json()).content[0].text,"Text answer");
});

test("a capacity meter can drive original artwork while an invalid physical scale cannot",async()=>{
  const p={...layouts[0],companionLayout:`
    bind("size",240,48);circle("dial",40,140,10,"#f84");drive("dial","size",300,0,180);
  `};
  const [,meter]=simulate(p,"",await drawSimulation(p));
  for(const [i,count] of [0,1,2,1].entries()){
    const track=meter.tracks.find(t=>t.frame===i && t.id==="art-dial");
    close(track.points[12][0],100*count);
    close(track.points[12][2],60*count);
    if(i)assert.deepEqual(track.points[0],meter.tracks[i-1].points.at(-1));
  }
  const unbounded={...p,capacity:undefined};
  const invalid=await drawSimulation(unbounded);
  assert.throws(()=>simulate(unbounded,"",invalid),/No defined scale/);
});

test("DeepSeek shorthand ends with computed captions only after a matching receipt",async()=>{
  const prompt="How does a FIFO queue change? Enqueue A, enqueue B and dequeue once.";
  const send=chatCompletions("https://example.test","fixture","deepseek-v4",async(_,opts)=>{
    assert.equal(JSON.parse(opts.body).tools[0].function.name,"simulate_system");
    return Response.json({choices:[{finish_reason:"tool_calls",message:{tool_calls:[
      {id:"q",type:"function",function:{name:"simulate_system",arguments:JSON.stringify(queue)}}
    ]}}]});
  },0,prompt);
  const call=(await (await send({messages:[{role:"user",content:prompt}],tools})).json()).content[0].input;
  const receipt={revision:2,beatNo:1,nodeId:"one",refMap:{simulation:"one",output:"two"}};
  for(const patch of [{error:"rejected"},{revision:1},{nodeId:"other"},{refMap:{simulation:"one",output:"one"}},{}]){
    let text;
    const submit=limitBeatRepairs(async()=>({...receipt,...patch}),prompt,s=>{text=s});
    await submit(call);
    if(Object.keys(patch).length)assert.equal(text,undefined);
    else assert.match(text,/Dequeue returns A.*Front is B. Size is 1/);
  }
});
