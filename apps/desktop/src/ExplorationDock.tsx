import {useLayoutEffect,useRef} from "react";
import type {Exploration} from "@ls/presentation";
import "./exploration.css";

export function ExplorationDock({tree,title,canExplore,disabled,detail,visit}:{
  tree:Exploration;title:string;canExplore:boolean;disabled:boolean;detail?:string;visit:(id?:string)=>void;
}){
  const path=useRef<HTMLDivElement>(null);
  const current=tree.trail.at(-1);
  const parent=tree.trail.at(-2);
  useLayoutEffect(()=>{
    const row=path.current;
    if(row)row.scrollLeft=row.scrollWidth;
  },[current?.id,title]);
  if(!current || (!parent && !canExplore && !tree.children.length))return null;
  return <div className="explore-dock" role="navigation" aria-label="Exploration path">
    {parent && <button type="button" className="branch-back" disabled={disabled||parent.archived}
      aria-label={"Return to "+parent.title} title={parent.archived?"Restore this chat from History first":parent.title}
      onClick={()=>visit(parent.id)}>←</button>}
    <div className="explore-trail" ref={path}>
      {tree.trail.map(item=>item.id===current.id?
        <span key={item.id} aria-current="page" title={item.detail || title}>{title}</span>:
        <button type="button" key={item.id} disabled={disabled||item.archived} title={item.title}
          onClick={()=>visit(item.id)}>{item.title}{item.archived?" (archived)":""}</button>)}
    </div>
    {tree.children.length>0 && <select aria-label="Reopen exploration" value="" disabled={disabled}
      onChange={e=>{if(e.currentTarget.value)visit(e.currentTarget.value);}}>
      <option value="" disabled>Branches ({tree.children.length})</option>
      {tree.children.map(child=><option key={child.id} value={child.id}>{child.title}</option>)}
    </select>}
    {canExplore && <button type="button" className="branch-create" disabled={disabled}
      title={"Explore "+(detail || "this object")+" in a separate scene. Leave this draft here."}
      onClick={()=>visit()}><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M4 14V2m0 9c0-5 8-1 8-8M9 6l3-3 3 3"/></svg>Explore</button>}
  </div>;
}
