import assert from "node:assert/strict";
import test from "node:test";
import { anchorFor, capacity, salience, solve, validate } from "@ls/layout";
import { createSolver } from "@ls/layout-worker";

function scene(count = 3, w = 1440, h = 900) {
  return {
    solveId: 1, activeMs: 0,
    stamp: { version: 1, sessionId: "demo", viewEpoch: "epoch", candidateId: "first",
      baseRev: 0, layoutGeneration: 1, displayGeneration: 1 },
    safe: { x: 0, y: 0, w, h }, exclusions: [],
    nodes: Array.from({ length: count }, (_, i) => ({
      id: String(i), prior: 0.5, intentQ: i === 0 ? 600 : 200, intentAtMs: 0, touches: [],
      minSize: { focus: { w: 240, h: 120 }, field: { w: 160, h: 80 } },
    })),
    focus: [{ id: "0", omegaQ: 1000 }], links: [["0","1"],["0","2"]],
  };
}

test("linked computed histories stay secondary through focus changes and stack on portrait displays",()=>{
  const q=scene(2,1800,930);
  q.links=[["0","1"]];
  q.focus.push({id:"1",omegaQ:850});
  q.nodes.forEach((n,i)=>Object.assign(n,{diagram:true,modelView:i?"history":"travel"}));
  const pair=()=>{
    const r=solve(q);
    assert.ok(validate(q,r.layout));
    return r.layout.map(p=>p.rect);
  };
  const [main,history]=pair();
  assert.ok(main.w>history.w*2 && main.h>history.h && history.x>main.x+main.w);
  q.focus.reverse();
  assert.deepEqual(pair(),[main,history]);
  q.nodes[0].modelView="subject";
  assert.ok(pair()[0].w<main.w);
  q.safe={x:10,y:10,w:740,h:1190};
  q.exclusions=[{x:80,y:1020,w:500,h:160}];
  const [top,bottom]=pair();
  assert.ok(top.y+top.h<bottom.y && bottom.y+bottom.h<=1008);
  q.safe={x:0,y:0,w:980,h:530};
  q.exclusions=[];
  pair();
});

test("a diagram can share the scene with other diagrams, captions and illustrations",()=>{
  const q=scene(4,1400,850);
  q.exclusions=[{x:350,y:710,w:700,h:140}];
  q.nodes[0].diagram=true;
  q.nodes[1].diagram=true;
  q.nodes[2].visual=true;
  const result=solve(q);
  assert.equal(result.status,"ok");
  assert.ok(validate(q,result.layout));
  assert.equal(result.layout.length,4);
  assert.ok(result.layout[0].rect.w>850);
  assert.ok(result.layout.every(p=>p.rect.y+p.rect.h<=698));
  q.focus=[{id:"1",omegaQ:1000}];
  assert.equal(solve(q).layout[0].id,"1");
});

test("diagram and drawing panels respond to attention, intent and active-time decay",()=>{
  for(const kind of ["diagram","drawing"]){
    const q=scene(3,1400,850);
    q.exclusions=[{x:350,y:710,w:700,h:140}];
    if(kind==="diagram")q.nodes[0].diagram=true;
    else q.nodes.forEach(n=>{n.visual=true;});
    const sample=()=>{
      const {layout}=solve(q);
      assert.ok(validate(q,layout));
      q.previous=Object.fromEntries(layout.map(p=>[p.id,p.rect]));
      return layout.find(p=>p.id==="2").rect.w;
    };
    const small=sample();
    q.nodes[2].intentQ=1000;
    const important=sample();
    assert.ok(important>small);
    q.nodes[2].touches=[{atActiveMs:0,weightQ:1000}];
    const attended=sample();
    assert.ok(attended>important);
    q.activeMs=900000;
    assert.ok(sample()<attended);
  }
});

test("drawings span the field in causal order and fit above the composer",()=>{
  for(const [w,h] of [[1390,860],[354,808]]){
    const q=scene(3,w,h);
    q.nodes.forEach(n=>{n.visual=true;n.minSize={focus:{w:180,h:170},field:{w:148,h:128}};});
    q.nodes.reverse();
    q.links=[["0","1"],["1","2"]];
    q.exclusions=[{x:0,y:h-150,w,h:150}];
    const result=solve(q);
    assert.equal(result.status,"ok");
    assert.deepEqual(result.layout.map(p=>p.id),["0","1","2"]);
    assert.ok(validate(q,result.layout));
    const axis=w>h?"x":"y";
    assert.ok(result.layout[0].rect[axis]<result.layout[2].rect[axis]);
  }
});

test("LLD-A nominal capacity, clipping and union of overlapping exclusions", () => {
  const { safe } = scene();
  assert.deepEqual(capacity(safe, []), { bands: 3, focus: 2, fields: 4, budget: 480000 });
  const left = { x: -40, y: 0, w: 280, h: 930 };
  assert.equal(capacity(safe, [left, left]).bands, 2);
  assert.deepEqual(capacity(safe, [left, { ...left, x: 0, w: 300 }]),
    capacity(safe, [{ x: 0, y: 0, w: 300, h: 900 }]));
});

test("attention and intent have separate half-lives and pins preserve a floor", () => {
  const n = scene().nodes[0];
  n.touches = [{ atActiveMs: 0, weightQ: 800 }];
  const half = { ...n, touches: [{ atActiveMs: 0, weightQ: 200 }], intentQ: 300 };
  assert.equal(salience(n, 180000, 0), salience(half, 0, 0));
  assert.ok(salience(n, 0, 1) > salience(n, 0, 0));
  n.pin = { minLOD: "field", maxRadiusQ: 500, salienceFloorQ: 950 };
  assert.equal(salience(n, 999999, 0), 0.95);
});

test("equal and unequal foci, disconnected fallback and stabilized distant weights", () => {
  const foci = ["0","1"].map(id => ({ id, weight: 1, hops: new Map([["0",0],["1",100],["2",1000]]) }));
  const centers = new Map([["0",{ x: 0, y: 20 }],["1",{ x: 100, y: 20 }]]);
  const fallback = { x: 12, y: 14 };
  const anchor = (id = "2") => anchorFor(id,foci,centers,fallback);
  assert.deepEqual(anchor(), { x: 50, y: 20 });
  foci[0].weight = 0.25;
  assert.ok(Math.abs(anchor().x - 80) < 0.0001);
  assert.equal(anchor("disconnected").x, 80);
  foci[0].weight = foci[1].weight = 0;
  assert.equal(anchor().x, 50);
  assert.equal(anchorFor("x", [], centers, fallback), fallback);
  assert.throws(() => anchorFor("x", foci, centers, fallback, 0));
});

test("multi-focus scene stays deterministic under graph and input permutation", () => {
  const q = scene(5, 1920, 1080);
  q.focus.push({ id: "1", omegaQ: 1000 });
  q.links.push(["1","2"]);
  const result = solve(q);
  assert.equal(result.status, "ok");
  assert.ok(validate(q,result.layout));
  const [a,b] = result.layout.filter(p => p.band === "focus").map(p => p.rect);
  const middle = result.layout.find(p => p.id === "2").anchor;
  assert.equal(middle.x, (a.x + a.w/2 + b.x + b.w/2)/2);
  q.nodes.reverse(); q.links.reverse(); q.focus.reverse();
  assert.deepEqual(solve(q), result);
});

test("wide view distributes related notes on both sides of the primary focus", () => {
  const q = scene();
  const result = solve(q);
  const [focus, a, b] = result.layout;
  assert.ok(a.rect.x > focus.rect.x + focus.rect.w);
  assert.ok(b.rect.x + b.rect.w < focus.rect.x);
  const bad = structuredClone(result.layout);
  bad[1].rect = focus.rect;
  assert.equal(validate(q,bad), false);
});

test("narrow geometry and saturated pins fail without dropping protected content", () => {
  const q = scene(2, 200, 3000);
  assert.ok(capacity(q.safe,[]).focus > 0);
  assert.equal(solve(q).status,"infeasible");
  const p = scene(2);
  p.nodes[1].pin = { minLOD: "focus", salienceFloorQ: 700, maxRadiusQ: 100 };
  assert.equal(solve(p).diagnostic,"capacity.pinSaturation");
  p.nodes[1].pin.minLOD = "field";
  p.nodes[1].pin.maxRadiusQ = 0;
  assert.equal(solve(p).diagnostic,"capacity.pinSaturation");
  const small = scene(3,1080,720);
  const reduced = solve(small);
  assert.equal(reduced.status,"degraded");
  assert.equal(reduced.evictions.length,2);
  assert.equal(small.nodes.length,3);
});

test("bounded display sweep enforces actual sizes, separation and composer clearance", () => {
  for (let i=0; i<60; i++) {
    const q = scene(1 + i%12, 850 + i*19, 600 + (i%13)*39);
    q.exclusions.push({ x: Math.floor(q.safe.w/2)-285, y:q.safe.h-140, w:570, h:125 });
    q.nodes[0].minSize.focus.w = 300 + i%4*60;
    const result = solve(q);
    if (result.status === "infeasible") { assert.equal(result.layout.length,0); continue; }
    assert.ok(validate(q,result.layout));
    assert.equal(result.layout.length + result.evictions.length,q.nodes.length);
    for (const { rect } of result.layout) {
      assert.ok(rect.y+rect.h+12 <= q.exclusions[0].y || rect.x+rect.w+12 <= q.exclusions[0].x ||
        rect.x >= q.exclusions[0].x+582);
    }
  }
});

test("worker coalesces resizes, drops stale generations and stops publishing after disposal", () => {
  const sent = [], published = [];
  const worker = { postMessage: q => sent.push(q.solveId), terminate() {} };
  const client = createSolver(r => published.push(r.solveId), assert.fail, worker);
  const requests = [1,2,3].map(solveId => ({ ...scene(), solveId }));
  requests.forEach(client.submit);
  assert.deepEqual(sent,[1]);
  worker.onmessage({data:solve(requests[0])});
  assert.deepEqual(sent,[1,3]);
  const response = solve(requests[2]);
  worker.onmessage({data:{ ...response, stamp:{ ...response.stamp, viewEpoch:"old" } }});
  assert.deepEqual(published,[]);
  worker.onmessage({data:response});
  client.dispose();
  worker.onmessage({data:response});
  assert.deepEqual(published,[3]);
});
