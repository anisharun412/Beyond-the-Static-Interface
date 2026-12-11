import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { createPortal } from "react-dom";
import type { Projection } from "@ls/presentation";

type Chat = { id: string; title: string; status: "active" | "history" | "archived" };
type Message = { id: number; role: string; body: string; revision: number };
export type Mode = "prompt" | "text" | "flow";

export function ChatControls({ view, flush, onSwitch, choose, example, settings, disabled }: {
  view: string; flush: () => Promise<void>; onSwitch: (p: Projection) => void;
  choose: (mode: Mode) => void; example: () => void; settings: () => void; disabled: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dwell = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lock = useRef(false);
  const [busy,setBusy] = useState(false);
  const [panel,setPanel] = useState<"commands"|"chats">("commands");
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState("");
  const [offset,setOffset] = useState(0);
  const [refresh,setRefresh] = useState(0);
  const [chats,setChats] = useState<Chat[]>([]);
  const [messages,setMessages] = useState<Message[]>([]);
  const [older,setOlder] = useState(false);
  const [rename,setRename] = useState<Chat>();
  const [error,setError] = useState("");
  const command = <T,>(action: object) => invoke<T>("scene_chat",{view,action});
  function show(which:typeof panel) {
    if (disabled || document.querySelector("dialog[open]")) return;
    setPanel(which); setError(""); setRename(undefined); setOpen(true);
    dialog.current?.showModal();
  }
  function select(action:()=>void) { dialog.current?.close(); action(); }
  async function change(action:object) {
    if (lock.current || disabled) return;
    lock.current=true; setBusy(true); setError("");
    try {
      await flush();
      const next=await command<Projection|null>(action);
      if (next) { dialog.current?.close(); onSwitch(next); }
      else { setRename(undefined); setRefresh(n=>n+1); }
    } catch { setError("Could not change chats. Your current draft is still here."); }
    finally { lock.current=false; setBusy(false); }
  }
  useEffect(()=>{
    if (!open || panel!=="chats") return;
    let current=true;
    command<Chat[]>({type:"list",query,offset}).then(value=>{if(current)setChats(value);})
      .catch(()=>{if(current)setError("Could not read chats.");});
    return ()=>{current=false;};
  },[view,open,panel,query,offset,refresh]);
  useEffect(()=>{
    if (!open || panel!=="chats") return;
    let current=true;
    command<Message[]>({type:"messages",before:null}).then(value=>{
      if(current){setMessages(value);setOlder(value.length===32);}
    }).catch(()=>{if(current)setError("Could not read the transcript.");});
    return ()=>{current=false;};
  },[view,open,panel,refresh]);
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if(e.key==="F11" && !e.repeat && !document.querySelector("dialog[open]")){
        e.preventDefault();void invoke("scene_toggle_fullscreen").catch(()=>show("commands"));return;
      }
      if(e.isComposing || e.repeat || e.altKey || e.shiftKey || !e.ctrlKey || disabled ||
        document.querySelector("dialog[open]")) return;
      if(e.key.toLowerCase()==="k"){e.preventDefault();show("commands");}
      if(e.key.toLowerCase()==="n"){e.preventDefault();show("chats");void change({type:"new"});}
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  });
  useEffect(()=>()=>clearTimeout(dwell.current),[]);
  return <>
    <button type="button" disabled={disabled} aria-keyshortcuts="Control+K" aria-haspopup="dialog"
      onClick={()=>show("commands")}>Commands</button>
    {createPortal(<button className="chat-edge" aria-label="Open chat history" type="button" onClick={()=>show("chats")}
      onPointerEnter={()=>{dwell.current=setTimeout(()=>show("chats"),350);}}
      onPointerLeave={()=>clearTimeout(dwell.current)}>Chats</button>, document.body)}
    <dialog className="chat-panel" ref={dialog} aria-labelledby="chat-heading"
      onClose={()=>setOpen(false)} onKeyDown={e=>e.stopPropagation()}>
      <header><h2 id="chat-heading">{panel==="commands"?"Commands":"Chats"}</h2>
        <button type="button" onClick={()=>dialog.current?.close()}>Close</button></header>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}><button type="button" onClick={()=>void change({type:"new"})}>New Chat</button>
        {panel==="commands"?<>
          <button type="button" onClick={()=>setPanel("chats")}>Chat history</button>
          <button type="button" onClick={()=>select(()=>choose("prompt"))}>Ask about the scene</button>
          <button type="button" onClick={()=>select(()=>choose("text"))}>Write a local note</button>
          <button type="button" onClick={()=>select(()=>choose("flow"))}>Create a local flow</button>
          <button type="button" onClick={()=>select(example)}>Explore the blue hour</button>
          <button type="button" onClick={()=>select(settings)}>Settings</button>
          <button type="button" onClick={()=>void invoke("scene_toggle_fullscreen").then(()=>dialog.current?.close()).catch(()=>setError("Could not change the display."))}>Toggle full screen</button>
        </>:<>
          <label>Search chats<input type="search" value={query} maxLength={100}
            onChange={e=>{setQuery(e.target.value);setOffset(0);}}/></label>
          {chats.map(chat=><div className="chat-row" key={chat.id}>
            {chat.status==="history"?<button type="button" onClick={()=>void change({type:"open",id:chat.id})}>{chat.title}</button>
              :<strong>{chat.title} <small>{chat.status==="active"?"Current":"Archived"}</small></strong>}
            <button type="button" aria-label={"Rename "+chat.title} onClick={()=>setRename(chat)}>Rename</button>
            <button type="button" onClick={()=>void change({type:chat.status==="archived"?"restore":"archive",id:chat.id})}>
              {chat.status==="archived"?"Restore":"Archive"}</button>
          </div>)}
          {offset>0 && <button type="button" onClick={()=>setOffset(offset-50)}>Previous chats</button>}
          {chats.length===50 && <button type="button" onClick={()=>setOffset(offset+50)}>More chats</button>}
          {rename && <label>Chat title<input value={rename.title} maxLength={100} onChange={e=>setRename({...rename,title:e.target.value})}/>
            <button type="button" disabled={!rename.title.trim()} onClick={()=>void change({type:"rename",id:rename.id,title:rename.title})}>Save title</button></label>}
          <h3>Current conversation</h3>
          {older && <button type="button" onClick={async()=>{
            setBusy(true);
            try { const page=await command<Message[]>({type:"messages",before:messages[0].id});
              setMessages([...page,...messages]);setOlder(page.length===32);
            }catch{setError("Could not load older messages.");}finally{setBusy(false);}
          }}>Earlier messages</button>}
          {messages.length===0 && <p>No messages yet.</p>}
          {messages.map(m=><p key={m.id}><strong>{m.role==="user"?"You":m.role==="assistant"?"Claude":"Tool"}</strong><br/>{m.body}</p>)}
        </>}
      </fieldset>
    </dialog>
  </>;
}
