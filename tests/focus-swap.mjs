import { createCatalog } from "@ls/catalog";
import { emptyScene, sha256 } from "@ls/core";
import { verifyPlan } from "../services/scene-controller/src/gate.ts";

// Reproduce the archived 0.3.3 focus-switch probe using the production gate.
export async function focusSwap(reducedMotion=false,w=1440,h=900) {
  const cat=await createCatalog(...[...'abcdefa'].map(c=>c.repeat(64)));
  const stage={title:'Zoom',actors:[{id:'sun',label:'Sun',layers:[{path:'M10 10L70 10L70 80Z',fill:'#ffe500'}]}],cues:[{caption:'Start',rows:[['sun']],shot:[80,50,1],seconds:3},{caption:'Zoom',rows:[['sun']],shot:[40,30,3],seconds:15}]};
  const ids=['1','2','3'].map(c=>c.repeat(64));
  const state={...emptyScene('audit'),rev:3,focusId:ids[0]};
  for (const [i,id] of ids.entries()){
    const component=i===0?cat.stageRef:cat.refFor('prose');
    const props=i===0?stage:{text:'Explanation '+i};
    state.nodes.set(id,{id,component,kind:component.kind,props,semanticContentHash:await sha256({component,props}),
      bornSeq:i+1,lastSeq:i+1,contentRev:1,state:'live',pinned:false,touches:[],intentQ:i?0:1000,intentAtMs:0});
  }
  const display={w,h,boxW:Math.min(w-40,700),boxH:140,bottom:30,generation:1,epoch:'audit',reducedMotion};
  const first=await verifyPlan(state,cat,{display,sourceFrame:0,rendered:[]},'first',1,3,'a'.repeat(64),true);
  const rendered=first.plan.tracks.map(t=>({item:t.item,pose:t.to,velocity:{}}));
  state.focusId=ids[1];state.rev++;state.nodes.get(ids[1]).intentQ=1000;
  const {plan}=await verifyPlan(state,cat,{display,sourceFrame:1,rendered},'next',2,3,'b'.repeat(64));
  return plan;
}
