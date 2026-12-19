import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {Glyph,Thread,type Message} from "./Desktop";

export type SceneConversationState={
  open:boolean;
  setOpen:(value:boolean)=>void;
  latest:string;
  agent:string;
  selected?:string;
  region?:string;
};

export function useSceneConversation(enabled:boolean){
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    if(!enabled){setOpen(false);return;}
    function key(e:KeyboardEvent){
      if(e.repeat || e.defaultPrevented || e.isComposing || document.querySelector("dialog[open],:popover-open"))return;
      if(e.ctrlKey && e.shiftKey && !e.altKey && e.key.toLowerCase()==="c"){
        e.preventDefault();setOpen(v=>!v);
        if(open)document.querySelector<HTMLButtonElement>("[aria-controls=scene-conversation]")?.focus();
      }
      if(e.key==="Escape" && open){
        e.preventDefault();setOpen(false);
        document.querySelector<HTMLButtonElement>("[aria-controls=scene-conversation]")?.focus();
      }
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[open,enabled]);
  return {open:enabled && open,setOpen};
}

// Keep the drawer outside the measured composer and the scene's hit layer.
// Its position can change without invalidating an in-flight presentation.
export function SceneConversation({state,messages,title,earlier,waiting,loading,error,retry}:{
  state:SceneConversationState;messages:Message[];title?:string;earlier?:()=>void;
  waiting:boolean;loading:boolean;error:string;retry:()=>void;
}){
  const panel=useRef<HTMLElement>(null);
  const {selected,region,setOpen}=state;
  useLayoutEffect(()=>{
    const el=panel.current!;
    function position(){
      const node=[...document.querySelectorAll<HTMLElement>(".field article")].find(a=>a.dataset.object===selected);
      const part=region && node?[...node.querySelectorAll<HTMLElement>("[data-region]")]
        .find(p=>p.dataset.region===region && p.getClientRects().length):undefined;
      const box=(part??node)?.getBoundingClientRect();
      el.dataset.side=box && box.left+box.width/2>innerWidth/2?"left":"right";
      const topSpace=box?box.top-68:0;
      // Actor labels can sit outside the circular button's hit box.
      const label=part?.querySelector(".actor-name")?.getBoundingClientRect();
      const lowerSpace=box?document.querySelector(".composer")!.getBoundingClientRect().top-Math.max(box.bottom,label?.bottom??0)-24:0;
      el.dataset.edge=lowerSpace>topSpace?"bottom":"top";
      el.style.setProperty("--clear-space",Math.max(140,topSpace,lowerSpace)+"px");
    }
    position();
    window.addEventListener("resize",position);
    document.addEventListener("dyui:presentation",position);
    return ()=>{
      window.removeEventListener("resize",position);
      document.removeEventListener("dyui:presentation",position);
    };
  },[selected,region]);
  useLayoutEffect(()=>{
    // A plain reply can open the drawer while the user writes a new draft.
    // Keep keyboard focus in the input in that case.
    if(!(document.activeElement instanceof HTMLTextAreaElement))panel.current?.querySelector("button")?.focus();
  },[]);
  function close(){
    setOpen(false);
    document.querySelector<HTMLButtonElement>("[aria-controls=scene-conversation]")?.focus();
  }
  return <aside className="scene-conversation" id="scene-conversation" ref={panel} aria-label="Scene conversation">
    <header><Glyph name="chat"/><div><strong>Conversation</strong><small>{title || "Current chat"}</small></div>
      <button type="button" onClick={close} aria-label="Close conversation" title="Close conversation (Esc)">×</button>
    </header>
    {error && <div role="alert">{error} <button type="button" onClick={retry}>Try again</button></div>}
    {!messages.length && !state.latest && !waiting && !error?
      <p role="status">{loading?"Loading messages…":"No messages yet. Ask a question below to start this conversation."}</p>:
      <Thread messages={messages} earlier={earlier} active={false} waiting={waiting}
        latest={state.latest} responseLabel={state.agent+" response"}/>}
  </aside>;
}
