import {compileExpression,formatReading,InvalidSimulation,type Model,type ModelRun} from "@ls/simulation";
import {round} from "./art.ts";

// An equation can occupy any numeric channel of a shape. IDs, paint and
// path data stay literal. Materialized tuples pass through the same strict
// guest and scene checks as QuickJS output before they can reach the screen.
export function equationArtwork(art:NonNullable<Model["art"]>,run:ModelRun){
  const names=new Set(Object.keys(run.frames[0]));
  const scopes=run.frames.map(frame=>new Map(Object.entries(frame)));
  const shapes=art.map(row=>{
    const [kind,id]=row;
    if(typeof id!=="string" || !/^[a-zA-Z][\w-]{0,26}$/.test(id))throw new InvalidSimulation("Give each shape a short id.");
    const paint=kind==="path"?3:kind==="circle"?5:kind==="rect" || kind==="line"?6:0;
    if(!paint)throw new InvalidSimulation("Use rect, circle, line or path for art.");
    const fields=row.slice();
    if(kind!=="circle" && fields.length===paint+1)fields.push(kind==="rect"?0:2);
    return fields.map((v,k)=>{
      if(k<2 || k===paint || kind==="path" && k===2 || typeof v==="number")return ()=>v;
      const evaluate=compileExpression(v,names);
      return (i:number)=>{
        const value=evaluate(scopes[i]);
        if(typeof value!=="number")throw new InvalidSimulation("A coordinate must be a scalar.");
        return round(value);
      };
    });
  });
  const count=run.signals.length;
  const columns=count===1?1:2;
  const rows=Math.ceil(count/columns);
  const frames=run.frames.map((_,i)=>shapes.map(shape=>shape.map(evaluate=>evaluate(i))));
  const ports=run.frames.map(()=>run.signals.map((s,j)=>{
    const width=480/columns;
    const length=s.label.length+1+Math.max(...s.values.map(v=>formatReading(v).length))+
      (s.unit?s.unit.length+1:0);
    const size=Math.min(15,Math.max(10,Math.floor((width-16)/(.62*length))));
    return ["bind",s.key,width*(j%columns+.5),178+(Math.floor(j/columns)+.5)*60/rows,size,null];
  }));
  return {frames,ports};
}
