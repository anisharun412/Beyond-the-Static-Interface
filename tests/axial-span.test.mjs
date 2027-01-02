import test from "node:test";
import {editSelected} from "../services/scene-controller/src/semantic-edit.ts";
import {compileGraph} from "../services/scene-controller/src/simulation/storyboard.ts";
import assert from "node:assert/strict";
import {sampleStudio,sampleMotion,drawingTime} from "@ls/choreography";
import {spatialFilm,spatialTool} from "../services/scene-controller/src/simulation/spatial-film.ts";
import {walkPaint} from "../services/scene-controller/src/simulation/spatial-constraints.ts";

const question="Show how an anchored tie stretches and contracts under changing load.";
test("profile authoring seats a serial mount with changing widths, repeated ink and unequal strokes",()=>{
  const q="How does a compression mount work? Show two rubber pads in series with a floating separator plate and a fixed base.";
  const plate={label:"Base",weight:10,color:"#123",widths:[89,95,89]};
  const pad={label:"Soft pad",weight:26,color:"#964",response:.8,bands:3,ink:"#fea",widths:[70,70]};
  const a={paper:"#fff",title:"Shared stroke",finish:"alloy",coupling:{
    direction:"up",fixed:plate,material:pad,moving:{...plate,label:"Divider"},
    second:{material:{...pad,label:"Stiff pad",color:"#158"},moving:{...plate,label:"Cap"}}
  },shots:[
    {focus:"fixed",caption:"Two pads share a plate."},
    {focus:"material",caption:"The lower pad compresses first.",lengthRatio:.7,camera:"follow"},
    {focus:"secondMaterial",caption:"The upper pad follows.",secondRatio:.86,camera:"push"},
    {focus:"end",caption:"Both recover.",lengthRatio:1,secondRatio:1,camera:"reveal"}
  ]};
  for(const direction of ["up","down","right","left"]){
    a.coupling.direction=direction;
    const s=spatialFilm(a,undefined,q);
    assert.deepEqual(compileGraph(s.semantic),s);
    const selection={regionId:"cue-1-story-material",studioSample:{index:1,progress:.8,entrance:1}};
    const changed=editSelected(s,selection,{action:"response",amount:.2},"Change the bulge.").scene;
    assert.equal(changed.semantic.plan.coupling.response,.2);
    assert.equal(s.semantic.plan.coupling.response,.8);
    assert.notDeepEqual(changed.frames[1],s.frames[1]);
    assert.deepEqual(changed.semantic.plan.coupling.second,s.semantic.plan.coupling.second);
    const dim=["up","down"].includes(direction)?"h":"w";
    const size=(i,k)=>box(sampleStudio(s.frames,i,1),k)[dim];
    assert.ok(size(1,"material")<size(0,"material"));
    assert.ok(Math.abs(size(1,"secondMaterial")-size(0,"secondMaterial"))<.02);
    assert.ok(size(2,"secondMaterial")<size(1,"secondMaterial"));
    assert.equal(size(3,"end"),size(0,"end"));
  }
});
function box(layers,id){
  const path=layers.find(v=>v.mark[1]==="story-"+id && !v.departing).mark[2];
  const start=Array.from(path.matchAll(/([MLQCZ])([^MLQCZ]*)/g),([,verb,p])=>({
    verb,values:p.match(/[-.\d]+/g)?.map(Number)??[]
  }));
  const xs=[],ys=[];
  walkPaint({parts:[{start}]},(x,y)=>{xs.push(x);ys.push(y);});
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  const mid=ys.filter((_,i)=>Math.abs(xs[i]-(l+r)/2)<.1);
  return {l,r,t,b,w:r-l,h:b-t,middle:mid.length?Math.max(...mid)-Math.min(...mid):null};
}

test("paint stays inside the narrow gauge section and an unbound liner cannot stick out on compression",()=>{
  const a=fixture(true);
  a.parts[1].path="M39 24H61V32Q61 35 56 35V46Q61 46 61 49V62H39V49Q39 46 44 46V35Q39 35 39 32Z";
  a.parts[3].path="M38 38H62V42H38Z";
  delete a.parts[3].mountedOn;
  a.parts[3].surfaceOf="tie";
  a.parts[3].copies=null;
  a.parts.push({id:"liner",label:"Inner liner",role:"body",color:"#a08",path:"M48 26H52V61H48Z"});
  const s=spatialFilm(a,undefined,question);
  for(const i of [1,3,4])for(const t of [0,.2,.55,.87,1]){
    const layers=sampleStudio(s.frames,i,t);
    const stripe=box(layers,"rib"),core=box(layers,"tie"),liner=box(layers,"liner");
    assert.ok(stripe.l>214 && stripe.r<266 && stripe.w>30);
    assert.ok(liner.t>core.t && liner.b<core.b);
  }
});

test("two nonlinear spans transfer motion across a rigid separator without accumulating drift",()=>{
  const q="Explain how two rubber pads in series compress between plates with a floating separator.";
  assert.ok(spatialTool(q).function.parameters.properties.coupling.properties.second);
  const parts=[
    ["anchor",9,17],["lower",17,44],["divider",44,49],["upper",49,76],["cap",76,84]
  ].map(([id,x,u],k)=>({id,label:id,role:"body",color:["#123","#643","#289","#946","#555"][k],
    path:"M"+x+" 35H"+u+"V65H"+x+"Z"}));
  const a={title:"Two stages",paper:"#fff",parts,coupling:{axis:"x",fixed:"anchor",material:"lower",moving:"divider",response:.9,
    second:{material:"upper",moving:"cap",response:.6}},shots:[
    {view:"wide",focus:"anchor",caption:"Two pads share a divider."},
    {view:"close",focus:"lower",lengthRatio:.65,caption:"The first pad shortens."},
    {view:"close",focus:"upper",secondRatio:.8,caption:"The second pad shortens."},
    {view:"close",focus:"divider",lengthRatio:1.14,secondRatio:1,caption:"Both surfaces move outward."},
    {view:"wide",focus:"cap",lengthRatio:1,caption:"Both pads return."}
  ]};
  const s=spatialFilm(a,undefined,q);
  const rest=sampleStudio(s.frames,0,1);
  for(const i of [4,1,3,2])for(let n=0;n<=16;n++){
    const layers=sampleStudio(s.frames,i,n/16);
    const boxes=parts.map(p=>box(layers,p.id));
    for(let k=1;k<boxes.length;k++)assert.ok(Math.abs(boxes[k].l-boxes[k-1].r)<.025);
    for(const k of [0,2,4])assert.ok(Math.abs(boxes[k].w-box(rest,parts[k].id).w)<.025);
  }
  const at=(i,id)=>box(sampleStudio(s.frames,i,1),id);
  assert.ok(at(1,"lower").h>at(0,"lower").h+8);
  assert.equal(at(3,"lower").h,at(0,"lower").h);
  assert.ok(at(3,"lower").middle>0 && at(3,"lower").middle<at(0,"lower").middle-2);
  assert.equal(at(1,"upper").w,at(0,"upper").w);
  assert.ok(at(2,"upper").h>at(1,"upper").h);
  assert.deepEqual(at(4,"cap"),at(0,"cap"));
  a.coupling.second.moving="divider";
  assert.throws(()=>spatialFilm(a,undefined,q),/distinct/);
});
function fixture(vertical=false,reversed=false){
  const rect=(id,label,x,y,u,v,color,mountedOn)=>{
    const pt=(a,b)=>{const n=reversed?100-a:a;return (vertical?[b,n]:[n,b]).join(" ");};
    return {id,label,path:"M"+pt(x,y)+"L"+pt(u,y)+"L"+pt(u,v)+"L"+pt(x,v)+"Z",color,mountedOn,role:"body"};
  };
  return {title:"Tension",paper:"#fff",coupling:{fixed:"root",moving:"cap",material:"tie",axis:vertical?"y":"x"},
    parts:[
      rect("root","Fixed mount",12,25,22,75,"#133"),
      rect("tie","Elastic band",24,39,62,61,"#276"),
      rect("cap","Clamp",63,28,71,72,"#832"),
      rect("rib","Band marking",38,39,42,61,"#126","tie"),
      rect("bolt","Fastener",65,41,69,59,"#411","cap")
    ],shots:[
      {view:"wide",focus:"root",caption:"One end is anchored."},
      {view:"close",focus:"cap",lengthRatio:1.3,camera:"follow",caption:"The clamp moves outward."},
      {view:"close",focus:"rib",frameWith:"cap",camera:"push",caption:"The marks are farther apart."},
      {view:"close",focus:"tie",lengthRatio:.73,camera:"follow",caption:"The material shortens."},
      {view:"wide",focus:"root",lengthRatio:1,camera:"reveal",caption:"The assembly returns to rest."}
    ]};
}

test("free contours keep both seams in either direction on both axes at arbitrary seek times",()=>{
  const fields=spatialTool(question).function.parameters.properties;
  assert.ok(fields.coupling && fields.shots.items.properties.lengthRatio);
  for(const vertical of [false,true])for(const reversed of [true,false]){
    const s=spatialFilm(fixture(vertical,reversed),undefined,question);
    let rigid,passenger,ratio;
    for(const i of [0,3,2,1,4])for(const t of [0,.15,.37,.5,.79,1]){
      const layers=sampleStudio(s.frames,i,t);
      const bounds=id=>{
        const path=layers.find(v=>v.mark[1]==="story-"+id && !v.departing).mark[2];
        const coords=path.match(/[\d.]+/g).map(Number).filter((_,k)=>k%2===Number(vertical)).map(v=>reversed?-v:v);
        return [Math.min(...coords),Math.max(...coords)];
      };
      const width=id=>bounds(id)[1]-bounds(id)[0];
      rigid??=width("cap");passenger??=width("bolt");ratio??=width("rib")/width("tie");
      assert.ok(Math.abs(bounds("root")[1]-bounds("tie")[0])<.02);
      assert.ok(Math.abs(bounds("tie")[1]-bounds("cap")[0])<.02);
      assert.ok(Math.abs(width("cap")-rigid)<.02 && Math.abs(width("bolt")-passenger)<.02);
      assert.ok(Math.abs(width("rib")/width("tie")-ratio)<.001);
    }
    assert.deepEqual(s.frames[4].filter(m=>m[0]==="path"),s.frames[0].filter(m=>m[0]==="path"));
    const camera=i=>s.tracks.find(t=>t.frame===i && t.members).points;
    assert.notDeepEqual(camera(1).at(-1),camera(2).at(-1));
    assert.deepEqual(camera(4).at(-1).slice(0,4),[0,0,0,1]);
    assert.ok(sampleMotion(camera(2),.7)[3]!==camera(2).at(-1)[3]);
    assert.equal(drawingTime(s.frames[1],1,0,.74),1);
  }
});

test("a single authored motif becomes stable repeated bands with a common selection id",()=>{
  const p=fixture();
  delete p.parts[3].mountedOn;
  Object.assign(p.parts[3],{surfaceOf:"Elastic_band",copies:4});
  Object.assign(p.coupling,{material:"TIE",fixed:"Fixed_mount",moving:"Clamp"});
  p.coupling.response=.8;
  const s=spatialFilm(p,undefined,question);
  for(let i=1;i<s.frames.length;i++)for(const t of [.25,.75,1]){
    const layers=sampleStudio(s.frames,i,t);
    const bands=layers.filter(l=>l.mark[1]==="story-rib");
    assert.equal(bands.length,1);
    assert.equal(bands[0].mark[2].split("M").length,5);
    assert.ok(box(layers,"rib").w<box(layers,"tie").w);
  }
  p.parts[3].surfaceOf="missing";
  assert.throws(()=>spatialFilm(p,undefined,question),/surfaceOf/);
});

test("invalid span references, impossible travel and incompatible motion never reach the stage",()=>{
  for(const bad of [
    a=>a.coupling.fixed="missing", a=>a.coupling.moving="tie",
    a=>a.parts[1].path="M15 2H65V7H15Z",
    a=>a.shots[1].lengthRatio=2, a=>a.shots[1].motion="slide",
    a=>a.shots[2].frameWith="unknown", a=>a.parts[0].mountedOn="cap",
    a=>a.shots[1].caption="The tie shortens.",
    a=>a.parts[4].path="M94 40H99V58H94Z",
    a=>a.shots[1].caption="The fixed mount moves toward the clamp."
  ]){
    const plan=fixture();bad(plan);
    assert.throws(()=>spatialFilm(plan,undefined,question),String(bad));
  }
});

test("paired and inspection shots also apply to an ordinary free-form story",()=>{
  const q="Show the inner workings of a moving clamp in a close-up.";
  const a=fixture();
  delete a.coupling;
  a.shots=[
    {view:"wide",focus:"root",caption:"A fixed mount faces the clamp."},
    {view:"close",focus:"cap",frameWith:"root",camera:"push",caption:"Compare the two ends."},
    {view:"close",focus:"cap",motion:"slide",caption:"The clamp slides."},
    {view:"close",focus:"cap",camera:"reveal",caption:"Both ends are visible."}
  ];
  const scene=spatialFilm(a,undefined,q);
  const camera=i=>scene.tracks.find(t=>t.frame===i && t.members).points.at(-1);
  const [dx,dy,,zoom]=camera(1);
  assert.ok(camera(2)[3]>zoom);
  for(const key of ["root","cap"]){
    const d=scene.frames[1].find(m=>m[1]==="story-"+key)[2];
    const coords=d.match(/[\d.]+/g).map(Number);
    for(let i=0;i<coords.length;i+=2){
      assert.ok(Math.abs((coords[i]-240)*zoom+dx)<240);
      assert.ok(Math.abs((coords[i+1]-130)*zoom+dy)<105);
    }
  }
  assert.deepEqual(camera(3).slice(0,4),[0,0,0,1]);
});
