import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Reply } from "./Reply";

export type Surface = "chat" | "scene" | "work";
export type Chat = {
  id:string; project?:string; title:string; status:"active"|"history"|"archived";
  task?:string; hasDraft:boolean; revision:number; blank?:boolean;
};
export type Message = { id:number; role:string; body:string; revision:number };

const paths = {
  rail:"M3 5h18v14H3z M9 5v14", plus:"M12 5v14 M5 12h14",
  chat:"M21 11a9 8 0 0 1-9 8c-1 0-3 0-4-.6L3 21l1.5-5.2A8 8 0 0 1 3 11a9 8 0 0 1 18 0Z",
  work:"M3 7h18v13H3z M8 7V4h8v3 M3 11l9 3 9-3 M12 12v4",
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6",
  folder:"M2 6a1 1 0 0 1 1-1h6l2 2h10v12H2V6ZM2 10h19",
  scene:"M3 4h18v14H3z M8 21h8 M10 8l5 3-5 3Z",
  settings:"M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  expand:"M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5",
  arrow:"M12 20V4m-7 7 7-7 7 7", down:"M6 9l6 6 6-6",
  note:"M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3",
  flow:"M2 4h8v6H2z M14 14h8v6h-8z M6 10v7h8",
  eclipse:"M18 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM13 5a7 7 0 0 0 0 14M20 3v4m-2-2h4",
  csv:"M3 4h18v16H3z M3 9h18M3 14h18M10 9v11",
  more:"M5 12h.1M12 12h.1M19 12h.1"
};
export function Glyph({name}:{name:keyof typeof paths}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none"
    stroke="currentColor" strokeWidth={name==="more"?3:1.6} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

export function Mark(){
  return <svg aria-hidden="true" viewBox="-28 -28 56 56" width="46" height="46" fill="none">
    {Array.from({length:12},(_,i)=><ellipse key={i} rx="8.5" ry="17" cy="-8"
      transform={`rotate(${i*30})`} stroke="currentColor" strokeWidth="1.45"/>)}
  </svg>;
}

export function Thread({messages,earlier,active,scene,waiting,latest,responseLabel}:{
  messages:Message[];earlier?:()=>void;active:boolean;scene?:()=>void;waiting:boolean;latest?:string;responseLabel?:string
}) {
  const last=messages.at(-1);
  // The native result can arrive just before the transcript refresh.
  const pending=latest && (last?.role!=="assistant" || last.body!==latest);
  const rows=pending?[...messages,{id:-1,role:"assistant",body:latest,revision:0}]:messages;
  const scroll=useRef<HTMLDivElement>(null);
  const anchor=useRef<number|undefined>(undefined);
  useLayoutEffect(()=>{
    const el=scroll.current;
    if(el){
      el.scrollTop=el.scrollHeight-(anchor.current??0);
      const latest=el.querySelector(".turn.assistant:last-of-type");
      if(anchor.current===undefined && latest && !waiting && rows.at(-1)?.role==="assistant"){
        const delta=latest.getBoundingClientRect().top-el.getBoundingClientRect().top-15;
        if(delta<0)el.scrollTop+=delta;
      }
    }
    anchor.current=undefined;
  },[messages[0]?.id,messages.at(-1)?.id,waiting,latest]);
  return <div className="desk-thread" ref={scroll} aria-label="Conversation" role="region" tabIndex={0}>
    <div>
      {earlier && <button type="button" className="desk-older" onClick={()=>{
        const el=scroll.current!;
        anchor.current=el.scrollHeight-el.scrollTop;
        earlier();
      }}>Load earlier messages</button>}
      {rows.map(m=><div key={m.id} className={"turn "+m.role}>
        <strong>{m.role==="user"?"You":m.role==="assistant"?<><Mark/>DyUI</>:
          m.revision===0 && m.body.startsWith("Exploring a saved scene:")?"Exploration context":"Tool"}</strong>
        <div className={m.role==="assistant" && m===rows.at(-1)?"agent-answer":undefined}
          aria-label={m.role==="assistant" && m===rows.at(-1)?responseLabel:undefined}>
          {m.role==="assistant"?<Reply text={m.body}/>:m.body}
        </div>
      </div>)}
      {waiting && <div className="desk-wait" role="status">Working…</div>}
      {active && <button type="button" className="desk-open" onClick={scene}><Glyph name="scene"/>Open current scene</button>}
    </div>
  </div>;
}

type Props = {
  opening?:ReactNode;
  surface:Surface; navigate:(v:Surface)=>void; active:boolean; blocked:boolean; asking:boolean;
  manage:(chat?:Chat)=>void; projects:()=>void; commands:()=>void; settings:()=>void; fullscreen:()=>void;
  create:()=>void; createWork:()=>void; select:(chat:Chat)=>void; chats:Chat[]; current?:Chat; project?:string;
  messages:Message[]; earlier?:()=>void; error:string; retry:()=>void; work:ReactNode; projectAgent?:ReactNode; loading:boolean;
};

export function Desktop(p:Props){
  const [tasks,setTasks]=useState(()=>localStorage.getItem("dyui.work.tab")==="tasks");
  const background=tasks || !p.projectAgent;
  const [collapsed,setCollapsed]=useState(()=>localStorage.getItem("dyui.sidebar")==="closed");
  const [drawer,setDrawer]=useState(false);
  const [small,setSmall]=useState(()=>matchMedia("(max-width: 800px)").matches);
  const rail=useRef<HTMLElement>(null);
  const toggle=useRef<HTMLButtonElement>(null);
  const visible=small?drawer:!collapsed;
  function toggleRail(){
    if(small)setDrawer(v=>!v);
    else {localStorage.setItem("dyui.sidebar",collapsed?"open":"closed");setCollapsed(!collapsed);}
  }
  useEffect(()=>{
    const mq=matchMedia("(max-width: 800px)");
    const update=()=>{setSmall(mq.matches);setDrawer(false);};
    mq.addEventListener("change",update);
    return ()=>mq.removeEventListener("change",update);
  },[]);
  useEffect(()=>{
    if(!drawer)return;
    rail.current?.querySelector("button")?.focus();
    const close=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!document.querySelector("dialog[open]")){setDrawer(false);toggle.current?.focus();}};
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  },[drawer]);
  function go(v:Surface){setDrawer(false);p.navigate(v);}
  const modes=<div className="desk-modes" role="group" aria-label="Workspace">
    <button type="button" aria-pressed={p.surface==="chat"} onClick={()=>go("chat")}><Glyph name="chat"/>Chat</button>
    <button type="button" aria-pressed={p.surface==="work"} onClick={()=>go("work")}><Glyph name="work"/>Work</button>
  </div>;
  if(p.surface==="scene")return <div className="scene-switch">{modes}</div>;
  return <>
    {drawer && <button type="button" className="rail-backdrop" aria-label="Dismiss sidebar" onClick={()=>setDrawer(false)}/>}
    {visible && <aside className="desk-rail" ref={rail} aria-label="Session sidebar">
      <div className="rail-logo"><span><Mark/>DyUI</span>
        <button type="button" aria-label="Collapse sidebar" onClick={toggleRail}><Glyph name="rail"/></button>
      </div>
      {modes}
      <div className="rail-actions">
        <button type="button" aria-label="New chat" disabled={p.blocked} onClick={p.create}><i><Glyph name="plus"/></i>New chat<kbd>Ctrl N</kbd></button>
        <button type="button" onClick={()=>p.manage()}><Glyph name="search"/>Search chats</button>
        <button type="button" onClick={p.projects}><Glyph name="folder"/>Projects</button>
        <button type="button" aria-label="Open command menu" onClick={p.commands}><Glyph name="flow"/>Commands<kbd>Ctrl K</kbd></button>
      </div>
      <div className="rail-label">Recents</div>
      <div className="rail-list">
        {p.loading && !p.chats.length && <small>Loading chats…</small>}
        {p.chats.map(chat=><div key={chat.id} className="rail-item" data-current={chat.status==="active"}>
          <button type="button" title={chat.title} aria-label={"Open chat "+chat.title} aria-current={chat.status==="active"?"page":undefined}
            disabled={p.blocked} onClick={()=>{setDrawer(false);p.select(chat);}}>
            <span>{chat.title}</span>
            {(chat.project || chat.task || chat.hasDraft) && <small>{[chat.project,chat.task && "Work · "+chat.task,chat.hasDraft && "Draft"].filter(Boolean).join(" · ")}</small>}
          </button>
          <button type="button" aria-label={"Manage "+chat.title} onClick={()=>p.manage(chat)}><Glyph name="more"/></button>
        </div>)}
        {p.chats.length>=50 && <button type="button" onClick={()=>p.manage()}>All chats</button>}
      </div>
      <button type="button" className="rail-settings" onClick={p.settings} aria-label="Open settings"><Glyph name="settings"/>Settings<kbd>Ctrl ,</kbd></button>
    </aside>}
    <div className="desk-header">
      {!visible && <button type="button" ref={toggle} aria-label="Open sidebar" onClick={toggleRail}><Glyph name="rail"/></button>}
      <button type="button" className="desk-title" aria-label="Manage current chat" onClick={()=>p.manage(p.current)}>
        <span>{p.project && p.project+" / "}{p.current?.title??"New chat"}</span><Glyph name="down"/>
      </button>
      {p.active && <button type="button" onClick={()=>go("scene")}><Glyph name="scene"/>Scene</button>}
      <button type="button" aria-label="Toggle full screen" onClick={p.fullscreen}><Glyph name="expand"/></button>
    </div>
    {p.error && <div className="desk-error" role="alert">{p.error} <button type="button" onClick={p.retry}>Try again</button></div>}
    {p.opening}
    {p.surface==="work" ? <div className="desk-work"><div className="work-layout">
      <div className="work-heading">
        {p.projectAgent && <div className="work-tabs" role="group" aria-label="Work mode">
          <button type="button" aria-pressed={!tasks} onClick={()=>{setTasks(false);localStorage.setItem("dyui.work.tab","agent");}}><Glyph name="folder"/>Project</button>
          <button type="button" aria-pressed={tasks} onClick={()=>{setTasks(true);localStorage.setItem("dyui.work.tab","tasks");}}><Glyph name="flow"/>Background</button>
        </div>}
        <button type="button" aria-label="New work session" disabled={p.blocked} onClick={p.createWork}><Glyph name="plus"/>New work session</button>
      </div>
      <div className="work-main" hidden={background}>{p.projectAgent}</div>
      <div className="work-tasks" hidden={!background}>{p.work}</div>
    </div></div> : !p.opening && (p.messages.length>0 || p.active || p.asking) && <Thread messages={p.messages} earlier={p.earlier}
      active={p.active} waiting={p.asking} scene={()=>go("scene")}/>}
  </>;
}
