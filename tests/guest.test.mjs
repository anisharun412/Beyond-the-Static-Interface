import assert from "node:assert/strict";
import test from "node:test";
import { register, render } from "@ls/component-author";
import { describeGuest } from "@ls/component-guest";

const def = {
  componentId: "milestone", version: 1, props: ["title","body"],
  focus: {minWidth:280,minHeight:160,regions:["title","body"]},
  field: {minWidth:180,minHeight:80,regions:["title"]},
  source: `({props,band})=>[
    {id:"title", role:"heading", text:props.title},
    ...(band==="focus"?[{id:"body", role:"paragraph", text:props.body}]:[])
  ]`
};
const sample = { title:"Test", body:"Review logs" };

test("registration retains the original guest version and checks every replay",async ()=>{
  const first = await register(def,sample,describeGuest);
  const second = await register({...def,version:2},sample,describeGuest);
  assert.notEqual(first.hash,second.hash);
  const output = await render(first,sample,"focus",describeGuest);
  assert.deepEqual(output.map(x=>x.text),["Test","Review logs"]);
  assert.equal((await render(first,sample,"field",describeGuest)).length,1);
  await assert.rejects(render({...first,version:2},sample,"field",describeGuest),/hash/);
  await assert.rejects(render(first,{...sample,extra:"no"},"focus",describeGuest),/props/);
  await assert.rejects(register({...def,source:"() => []"},sample,describeGuest));
  await assert.rejects(register({...def,source:'() => [{id:"html",role:"paragraph",text:"hello",style:"fixed"}]'},sample,describeGuest));
});

test("WASM guest has bounded execution and no host APIs",async ()=>{
  assert.deepEqual(await describeGuest("()=>[typeof fetch,typeof process,typeof document,typeof require,typeof Date,typeof Math.random]",{},"field"), Array(6).fill("undefined"));
  await assert.rejects(describeGuest("()=>{while(true){}}",{},"focus"), /evaluation/);
  await assert.rejects(describeGuest("()=> 'x'.repeat(20000)",{},"focus"), /output limit/);
  await assert.rejects(describeGuest("x".repeat(32769),{},"field"), /input limit/);
});
