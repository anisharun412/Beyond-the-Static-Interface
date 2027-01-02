import test from "node:test";
import assert from "node:assert/strict";
import {sampleStudio,sampleMotion,drawingTime} from "@ls/choreography";
import {spatialFilm,spatialTool} from "../services/scene-controller/src/simulation/spatial-film.ts";

const question="Show how an anchored tie stretches and contracts under changing load.";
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
