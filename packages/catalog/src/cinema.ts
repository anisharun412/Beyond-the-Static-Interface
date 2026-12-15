import {z} from "zod";
import type {Stage} from "./index.ts";
import {verifyPortal} from "./portal.ts";
import {verifyStage} from "./stage.ts";

// Author artwork in local space. The player alone knows the viewport, camera
// transform, collision bounds and cue clock. This contract has its own digest.
const id=z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,23}$/);
const line=(n:number)=>z.string().min(1).max(n).regex(/^[^\r\n]+$/).regex(/\S/);
const paint=z.string().regex(/^#(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/);
const coord=z.number().min(0).max(100);
const shift=z.number().min(-100).max(100);
const pose=z.tuple([shift,shift,z.number().min(-720).max(720),z.number().min(0).max(250),coord]);
const layer=z.strictObject({
  path:z.string().min(1).max(768).optional(),
  circle:z.tuple([coord,coord,z.number().positive().max(75)]).optional(),
  fill:paint.optional(),stroke:paint.optional(),width:z.number().min(.1).max(16).optional(),
  frames:z.array(pose).min(1).max(6).optional()
});
const drawing=z.array(layer).min(1).max(16);
const route=z.strictObject({
  from:id,to:id,label:line(32).optional(),color:paint.optional(),
  cargo:z.array(layer).min(1).max(5).optional(),group:z.number().int().min(1).max(8).optional()
});
export const cinemaProps=z.strictObject({
  title:line(80),background:paint,scenery:drawing.optional(),
  actors:z.array(z.strictObject({id,label:line(48),layers:drawing})).min(1).max(12),
  cues:z.array(z.strictObject({
    caption:line(240),camera:z.enum(["wide","push","track","pull"]).optional(),focus:id.optional(),
    rows:z.array(z.array(z.union([id,z.literal("-")])).min(1).max(8)).min(1).max(6).optional(),
    routes:z.array(route).min(1).max(8).optional(),
    changes:z.array(z.strictObject({id,layers:drawing})).min(1).max(12).optional()
  })).min(1).max(12)
});
export type Cinema=z.infer<typeof cinemaProps>;

function valid(layers:Cinema["actors"][number]["layers"]){
  return verifyPortal({layers}) && layers.every(l=>!l.path ||
    (!/[a-zA-Z]/.test(l.path.replace(/[MLHVCSQTZ]/g,"")) &&
      (l.path.match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)??[]).every(n=>+n>=0 && +n<=100)));
}

export function resolveCinema(input:unknown):Stage|undefined{
  const result=cinemaProps.safeParse(input);
  if(!result.success)return;
  const {title,background,actors,scenery,cues}=result.data;
  if((scenery && !valid(scenery)) || actors.some(a=>!valid(a.layers)))return;
  const ids=actors.map(a=>a.id);
  let rows=[ids.slice(0,6),ids.slice(6)].filter(row=>row.length);
  const shots=cues.map(c=>{
    rows=c.rows??rows;
    return {...c,rows,camera:c.camera??"wide" as const};
  });
  for(const c of shots){
    const routes=c.routes??[],changes=c.changes??[];
    if(c.rows.some(row=>row.every(id=>id==="-")) ||
      (c.camera==="push" && !c.focus) || (c.camera==="track" && !routes.length) ||
      (routes.some(r=>r.group!==undefined) && routes.some(r=>r.group===undefined)) ||
      new Set(routes.map(r=>[r.from,r.to,r.group].join(":"))).size!==routes.length ||
      routes.some(r=>r.cargo && !valid(r.cargo)) ||
      new Set(changes.map(m=>m.id)).size!==changes.length ||
      changes.some(m=>!c.rows.flat().includes(m.id) || !valid(m.layers)))return;
  }
  const stage:Stage={title,background,actors,cinema:true,...(scenery && {scenery}),cues:shots};
  return verifyStage(stage)?stage:undefined;
}
