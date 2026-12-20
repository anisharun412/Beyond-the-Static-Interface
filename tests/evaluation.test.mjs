import test from "node:test";
import assert from "node:assert/strict";
import {evaluationVariant} from "../services/scene-controller/src/turn-policy.ts";
import {graphScore,coolingScore,summarize,variants} from "../tools/evaluation/src/score.mjs";
import {assess} from "../tools/evaluation/src/quiz.mjs";

const trial={id:"first",task:"graph",version:"test",model:"fixture",variant:"director",
  outcome:"scene",elapsedMs:1000,openingMs:null,sceneMs:800,commitMs:770,
  input:100,output:30,calls:1,specialist:"none",customMotion:null,correct:true,cues:3};

test("evaluation switches can only remove capabilities on fresh eligible scenes",()=>{
  const input={evaluation:"original",sceneTurn:true,handoff:{revision:0}};
  for(const evaluation of variants)assert.equal(evaluationVariant({...input,evaluation},true),evaluation);
  assert.equal(evaluationVariant(input,false),undefined);
  for(const change of [{evaluation:"other"},{sceneTurn:false},...[{revision:2},{scope:{}},{continuation:{}},
    {conversation:[{}]},{nodes:[{}]}].map(h=>({handoff:{revision:0,...h}}))])
    assert.equal(evaluationVariant({...input,...change},true),undefined);
});

test("include failed attempts in the cost per committed scene, never invent usage or human results",()=>{
  const failure={...trial,id:"second",outcome:"timeout",sceneMs:null,correct:null};
  const input={trials:[trial,failure],usdPerMillion:{input:1,output:2}};
  const [empty,r]=summarize(input);
  assert.equal(empty.usdPerScene,null);
  assert.equal(r.comprehension,null);
  assert.equal(r.scenes,1);
  assert.equal(r.tokensPerScene,260);
  assert.equal(r.usdPerScene,320/1e6);
  assert.deepEqual(r.failures,[{id:"second",outcome:"timeout"}]);
  assert.equal(summarize({trials:[trial]})[1].usdPerScene,null);
  failure.output=null;
  assert.equal(summarize(input)[1].tokensPerScene,null);
  assert.equal(summarize(input)[1].usdPerScene,null);
  const a={trial:"first",correct:1,total:2};
  assert.deepEqual(summarize({...input,assessments:[a]})[1].comprehension,{assessments:1,correct:1,total:2});
  for(const row of [{...a,correct:3},{...a,trial:"second"}])
    assert.throws(()=>summarize({...input,assessments:[row]}));
  assert.throws(()=>summarize({trials:[trial,trial]}));
  assert.throws(()=>summarize({trials:[trial,{...failure,model:"other"}]}));
  const rejected={...trial,specialist:"fallback",reason:"parts"};
  assert.deepEqual(summarize({trials:[rejected]})[1].rejected,[{id:"first",reason:"parts"}]);
  assert.throws(()=>summarize({trials:[{...rejected,reason:"private content"}]}));
  assert.throws(()=>summarize({trials:[{...trial,reason:"parts"}]}));
  assert.throws(()=>summarize({trials:[{...rejected,simplified:true}]}));
  const simple={...trial,specialist:"accepted",simplified:true};
  assert.equal(summarize({trials:[simple]})[1].simplified,1);
});

test("score voluntary transfer questions without retaining the typed answers",async()=>{
  const answers=["y","0","4.375","56"];
  const ask=()=>answers.shift();
  assert.deepEqual(await assess(trial,ask),{trial:"first",correct:2,total:2});
  assert.deepEqual(await assess({...trial,task:"cooling"},ask),{trial:"first",correct:1,total:2});
  await assert.rejects(()=>assess(trial,()=>""),/Incomplete/);
  await assert.rejects(()=>assess({...trial,outcome:"text",correct:null},ask),/delivered/);
});

test("score witnessed values separately from scene delivery",()=>{
  const final={ready:"[]",order:"[A,B,C]"};
  assert.equal(graphScore([{ready:"[A]",order:"[]"},final]),true);
  assert.equal(graphScore([{ready:"[C]",order:"[A]"},final]),false);
  assert.equal(graphScore([{}]),null);
  assert.equal(coolingScore([[90,70],[55,35],[37.5,17.5],[28.75,8.75]]),true);
  assert.equal(coolingScore([[90,70],[35,55],[37.5,17.5],[28.75,8.75]]),false);
  assert.equal(coolingScore([]),null);
});
