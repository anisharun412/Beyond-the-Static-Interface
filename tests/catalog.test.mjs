import assert from "node:assert/strict";
import test from "node:test";
import { auditContrast, createCatalog, describe, paragraphRegions, regionRanges, verify } from "@ls/catalog";
import { layoutNodes, restore } from "@ls/presentation";
import { BackgroundController } from "@ls/scene-controller";
import { emptyScene } from "@ls/core";
import { fixture, batch, spawn } from "./scene-fixture.mjs";

test("stages preserve old identities, validate all frames and ground a repeated actor by cue",async()=>{
  const args=["a","b","c","d","e","f"].map(c=>c.repeat(64));
  const old=await createCatalog(...args),catalog=await createCatalog(...args,args[0]);
  assert.deepEqual(catalog.mermaidRef,old.mermaidRef);
  assert.deepEqual(catalog.refFor("diagram"),old.refFor("diagram"));
  const actors=Array.from({length:9},(_,i)=>({id:"n"+i,label:"Cell "+i}));
  const cue={caption:"Spread",rows:[actors.slice(0,4).map(a=>a.id),actors.slice(4).map(a=>a.id)],routes:[{from:"n1",to:"n4"}]};
  const stage={title:"Diffusion",actors,cues:[cue,{caption:"Spotlight",rows:[["n4"]]}]};
  const ref=catalog.stageRef;
  const content=catalog.resolve(ref,stage);
  const region=regionRanges(content,"focus").at(-1);
  assert.equal(region.id,"cue-1-n4");
  assert.equal(content.text.slice(region.start,region.end),"Cell 4");
  for (const change of [{actors:actors.concat(actors[1])},{background:"url(x)"},{actors:[{...actors[0],layers:[{path:"<script>",fill:"#fff"}]},...actors.slice(1)]},
    {cues:[{...cue,shot:[80,50,1]}]},{cues:[{...cue,focus:"missing"}]},{cues:[{...cue,routes:[{from:"n0",to:"n0"}]}]},
    {cues:[{...cue,rows:[...cue.rows,["n0"]]}]},{cues:[{...cue,seconds:-5}]},{cues:[cue,{caption:"Stale",rows:[["n4"]],routes:cue.routes}]}]) {
    assert.equal(catalog.accepts(ref,{...stage,...change}),false);
  }
});

test("Mermaid has separate identity, stable line regions and bounded plain source",async()=>{
  const args=["a","b","c","d","e","f"].map(c=>c.repeat(64));
  const catalog=await createCatalog(...args);
  const old=await createCatalog(...args.slice(0,-1));
  for(const kind of ["diagram","prose","portal","chart"])assert.deepEqual(catalog.refFor(kind),old.refFor(kind));
  const ref=catalog.mermaidRef;
  const source={title:"Queues",code:"flowchart LR\n  A --> B\n\n  A --> B"};
  const content=catalog.resolve(ref,source);
  assert.equal(content.mermaid.code,source.code);
  const ranges=regionRanges(content,"focus");
  assert.equal(ranges.at(-1).id,"source-3");
  assert.equal(ranges.at(-1).end,content.text.length);
  assert.equal(old.accepts(ref,source),false);
  assert.equal(catalog.accepts(catalog.refFor("diagram"),source),false);
  for(const code of ["foo","flowchart LR\nclick A callback","graph TD\nA[<img>]","%%{init:{}}%%\nflowchart TD",
    "graph LR\nA@{img: 'test'}","flowchart LR\nA-->B;click B callback","flowchart LR\n"+"a".repeat(513),
    "sequenceDiagram"+"\nA->>B: Hi".repeat(121)])assert.equal(catalog.accepts(ref,{...source,code}),false,code);
  assert.equal(catalog.accepts(ref,{...source,script:"console.log(1)"}),false);
});

test("original drawings are bounded, selectable and reject executable or malformed layers", async ()=>{
  const args=["a","b","c","d","e"].map(c=>c.repeat(64));
  const catalog=await createCatalog(...args);
  assert.deepEqual(catalog.storyRef,(await createCatalog(...args.slice(0,4))).storyRef);
  const ref=catalog.refFor("portal");
  const props={title:"New shape",caption:"A curve changes direction",layers:[
    {path:"M2,3 C10 11 12 13 14 15 Q20 12 35 8Z",fill:"#b43",frames:[[4,2,90,50,0]]},
    {circle:[50,50,36],stroke:"#112233",draw:true}]};
  const content=catalog.resolve(ref,props);
  assert.deepEqual(regionRanges(content,"focus"),[{id:"visual",start:0,end:content.text.length}]);
  assert.equal(catalog.accepts({...ref,hash:"1".repeat(64)},props),false);
  for(const layer of [{path:"M0 0 L"}, {path:"M0 0A5 5 0 2 1 6 7"}, {path:"M0 0 L800 9"},
    {path:"M0 0L4 5",onload:"alert()"}, {path:"<svg/>"}, {circle:[1,2,3],fill:"url(#evil)"},
    {circle:[1,2,3],frames:[[0,0,0,500,50]]}, {circle:[1,2,3],path:"M0 0L1 1"}]) {
    assert.equal(catalog.accepts(ref,{...props,layers:[{fill:"#123",...layer}]}),false);
  }
});

test("illustrated stories have a separate identity, strict semantics and stable selectable stages", async () => {
  const old = await createCatalog("a".repeat(64),"b".repeat(64),"c".repeat(64));
  const catalog = await createCatalog("a".repeat(64),"b".repeat(64),"c".repeat(64),"d".repeat(64));
  for (const kind of ["prose","diagram","chart"]) assert.deepEqual(old.refFor(kind),catalog.refFor(kind));
  const a = {label:"Light ☀",symbol:"sun",detail:"Absorbed by a panel."};
  const story = {title:"Two inputs",relation:"compare",stages:[a,a]};
  const card = catalog.resolve(catalog.storyRef,story);
  assert.deepEqual(regionRanges(card,"field").map(r=>r.id),["title"]);
  const ranges = regionRanges(card,"focus");
  assert.deepEqual(ranges.map(r=>r.id),["title","step-0","step-1"]);
  assert.equal(card.text.slice(ranges[2].start,ranges[2].end),a.label+"\n"+a.detail);
  for (const invalid of [{...story,relation:"cycle"},{...story,stages:[a,a,a]},
      {...story,stages:[a,{...a,symbol:"script"}]}, {...story,css:"unsafe"},
      {...story,stages:[a,{...a,label:"a".repeat(37)}]}]) assert.equal(catalog.accepts(catalog.storyRef,invalid),false);
  assert.equal(catalog.accepts(catalog.refFor("diagram"),story),false);
});

test("bundled content identity binds compiled bytes, kind, version and strict props", async () => {
  const registry = await createCatalog("a".repeat(64), "f".repeat(64));
  const other = await createCatalog("b".repeat(64), "f".repeat(64));
  const { ref } = registry;
  assert.notEqual(ref.hash, other.ref.hash);
  assert.deepEqual((await createCatalog("a".repeat(64), "f".repeat(64))).manifest(), registry.manifest());
  const manifest = registry.manifest();
  manifest.components[0].version = 8;
  assert.equal(registry.manifest().components[0].version, 1);
  const props = { text: "Heading", headingLevel: 2 };
  assert.ok(registry.accepts(ref, props));
  for (const identity of [other.ref, { ...ref, kind: "chart" }, { ...ref, version: 2 }, { ...ref, componentId: "other" }])
    assert.equal(registry.accepts(identity, props), false);
  for (const invalid of [{ text: " " }, { text: "a", style: {} }, { ...props, headingLevel: 8 }, { text: "a".repeat(8193) }])
    assert.equal(registry.accepts(ref, invalid), false);
  assert.throws(() => auditContrast("#ffffff", "#fafafa"));
  assert.equal(auditContrast("#000000", "#ffffff"), 21);
  await assert.rejects(createCatalog("unverified", "f".repeat(64)));
});

test("prose verifies both detail levels and refuses stale or out-of-bounds boxes", () => {
  const props = { text: "First\n\nSecond\n\nThird", headingLevel: 1 };
  const focus = describe(props, "focus"), field = describe(props, "field");
  assert.equal(focus.length, 3);
  assert.equal(field.length, 2);
  assert.equal(verify(props, "focus", field), false);
  const boxes = field.map(({ id }, i) => ({ id, x: 0, y: i * 20, w: 100, h: 20 }));
  assert.equal(paragraphRegions(field, 100, 40, boxes)[1].rect.y, 0.5);
  assert.deepEqual(paragraphRegions(field, 100, 40, boxes.toReversed()), []);
  assert.deepEqual(paragraphRegions(field, 99, 40, boxes), []);
});

test("diagram identity is independent of prose and mixed scenes retain component layout contracts", async () => {
  const catalog = await createCatalog("a".repeat(64), "b".repeat(64));
  const changed = await createCatalog("a".repeat(64), "c".repeat(64));
  assert.deepEqual(catalog.ref, changed.ref);
  const diagram = catalog.refFor("diagram");
  assert.notEqual(diagram.hash, changed.refFor("diagram").hash);
  assert.notEqual(catalog.hash, changed.hash);
  const props = { steps: ["Build", "Test 🧪", "Build"] };
  for (const bad of [{ steps: ["A"] }, { steps: ["A"," "] }, { steps: ["A","B\nC"] },
    { steps: Array(9).fill("A") }, { steps: ["A","b".repeat(97)] }, { ...props, x: 0 }, { text: "A" }]) {
    assert.equal(catalog.accepts(diagram, bad), false);
  }
  assert.equal(changed.accepts(diagram, props), false);
  assert.equal(catalog.accepts(catalog.ref, props), false);
  const items = restore({ nodes: [{ id:"one", component: diagram, props },
    { id:"two", component: catalog.ref, props:{ text:"Build" } }] }, catalog);
  const [a,b] = layoutNodes(items, catalog);
  assert.notDeepEqual(a.minSize, b.minSize);
  const ranges = regionRanges(items[0], "field");
  assert.deepEqual(ranges.map(r => r.id), ["step-0","step-2"]);
  assert.equal(ranges[1].start, "Build\nTest 🧪\n".length);
  assert.equal(items[0].text.slice(ranges[1].start, ranges[1].end), "Build");
});

test("scene controller accepts registered prose and refuses a substituted definition", async () => {
  const { host, writer } = fixture();
  const catalog = await createCatalog("c".repeat(64), "f".repeat(64));
  const controller = new BackgroundController(emptyScene("s"), host, writer, catalog);
  await assert.rejects(controller.submit(batch()), { code: "E2003" });
  await controller.submit(batch([{ ...spawn(), component: catalog.ref }]));
  assert.equal(controller.snapshot().nodes.size, 1);
});
